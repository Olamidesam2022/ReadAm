import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import type { Logger } from 'pino';
import type { AppContext, CompareCachedResult } from '../app.js';
import { AppError, errorBody, langOrDefault, MESSAGES, type Lang } from '../errors.js';
import { explainCompare, type CompareDocState } from '../pipeline/compareExplain.js';
import { extract, type Extraction, type StepDeps } from '../pipeline/extract.js';
import { normalise } from '../pipeline/normalise.js';
import { Deadline, StepTimer, TimeoutError, withTimeout } from '../pipeline/timeout.js';
import { validateFile } from '../pipeline/validate.js';
import { buildCompareChecklist } from '../rules/checklists.js';
import { compareDocuments, type CompareInputDoc } from '../rules/compare.js';
import { evaluate, type FiredFlag } from '../rules/engine.js';
import { docFlagId } from '../rules/flagIds.js';
import {
  DISCLAIMER,
  toAuthorityLetterResponseFields,
  toSaleResponseFields,
  toSurveyPlanResponseFields,
  toTenancyResponseFields,
  type CompareDocument,
  type CompareResponse,
} from '../schemas/contract.js';
import { CompareDocType, LangSchema } from '../schemas/fields.js';

/**
 * POST /api/compare: multipart, repeated `files` and `docTypes` in the same order (the `files[]` and
 * `docTypes[]` spellings work too), plus `lang`. 2 to 4 files, 10 MB each, 25 MB in total.
 * Each document is read on its own, in parallel; one that cannot be read gets an `error` and the
 * request still succeeds. The comparison engine then lines up details across documents.
 */

export const MIN_COMPARE_FILES = 2;
export const MAX_COMPARE_FILES = 4;
export const MAX_COMPARE_TOTAL_BYTES = 25 * 1024 * 1024;
/** A little over 25 MB, for the multipart framing. Larger declared bodies are refused before reading. */
const MAX_COMPARE_BODY_BYTES = MAX_COMPARE_TOTAL_BYTES + 1024 * 1024;
const FILE_FIELDS = new Set(['files', 'files[]']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_COMPARE_TOTAL_BYTES, files: MAX_COMPARE_FILES, fields: 12, fieldSize: 1024, parts: 20 },
}).any();

const bodyLang = (req: { body?: unknown }): Lang => langOrDefault((req.body as Record<string, unknown> | undefined)?.lang);

/** Beyond this, the body is not even drained: the connection is answered and closed. */
const MAX_DRAIN_BYTES = 64 * 1024 * 1024;

/**
 * Refuses a declared body over the limit without buffering it. The body is read and discarded first,
 * because answering mid-upload resets the connection and the browser would show a network error
 * instead of TOTAL_SIZE_EXCEEDED.
 */
const checkDeclaredSize: RequestHandler = (req, res, next) => {
  const declared = Number(req.headers['content-length']);
  if (!Number.isFinite(declared) || declared <= MAX_COMPARE_BODY_BYTES) return next();
  const error = new AppError('TOTAL_SIZE_EXCEEDED');
  if (declared > MAX_DRAIN_BYTES) {
    res.setHeader('Connection', 'close');
    return next(error);
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    next(error);
  };
  req.on('end', finish);
  req.on('error', finish);
  req.resume();
};

const uploadAll: RequestHandler = (req, res, next) => {
  upload(req, res, (err: unknown) => {
    if (!err) return next();
    res.locals.lang = bodyLang(req);
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_COUNT') return next(new AppError('TOO_MANY_FILES'));
      if (err.code === 'LIMIT_FILE_SIZE') return next(new AppError('TOTAL_SIZE_EXCEEDED'));
    }
    return next(new AppError('BAD_REQUEST', { message: MESSAGES.compareBody, cause: err }));
  });
};

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined ? [] : [value]);

/** Checks counts, sizes and enums, in that order. Returns the files paired with their types. */
function validateCompareRequest(files: Express.Multer.File[], body: Record<string, unknown>) {
  if (files.some((f) => !FILE_FIELDS.has(f.fieldname))) throw new AppError('BAD_REQUEST', { message: MESSAGES.compareBody });
  const rawTypes = asList(body.docTypes);
  if (files.length > MAX_COMPARE_FILES || rawTypes.length > MAX_COMPARE_FILES) throw new AppError('TOO_MANY_FILES');
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_COMPARE_TOTAL_BYTES) throw new AppError('TOTAL_SIZE_EXCEEDED');

  const lang = LangSchema.safeParse(body.lang);
  const docTypes = rawTypes.map((t) => CompareDocType.safeParse(t));
  if (
    !lang.success ||
    files.length < MIN_COMPARE_FILES ||
    docTypes.length !== files.length ||
    docTypes.some((t) => !t.success)
  ) {
    throw new AppError('BAD_REQUEST', { message: MESSAGES.compareBody });
  }
  return {
    lang: lang.data,
    documents: files.map((file, index) => ({ index, file, docType: (docTypes[index]?.data ?? 'sale') as CompareDocType })),
  };
}

type DocOutcome =
  | { ok: true; state: CompareDocState; input: CompareInputDoc }
  | { ok: false; state: CompareDocState; input: CompareInputDoc; error: AppError };

/** Fields for the response, fired flags (with document-prefixed ids) and the engine's view of one document. */
function evaluateDocument(index: number, extraction: Extraction): Omit<Extract<DocOutcome, { ok: true }>, 'ok'> {
  const readQuality = extraction.result.readQuality === 'poor' ? ('poor' as const) : ('good' as const);
  const prefix = (flags: FiredFlag[]) => flags.map((f) => ({ ...f, id: docFlagId(index, f.id) }));
  const base = { index, readQuality, error: null };
  switch (extraction.docType) {
    case 'tenancy': {
      const fields = extraction.result.fields;
      return {
        state: { ...base, docType: 'tenancy', fields: toTenancyResponseFields(fields), flags: prefix(evaluate('tenancy', fields)) },
        input: { index, docType: 'tenancy', fields },
      };
    }
    case 'sale': {
      const fields = extraction.result.fields;
      return {
        state: { ...base, docType: 'sale', fields: toSaleResponseFields(fields), flags: prefix(evaluate('sale', fields)) },
        input: { index, docType: 'sale', fields },
      };
    }
    case 'survey_plan': {
      const fields = extraction.result.fields;
      return {
        state: {
          ...base,
          docType: 'survey_plan',
          fields: toSurveyPlanResponseFields(fields),
          flags: prefix(evaluate('survey_plan', fields)),
        },
        input: { index, docType: 'survey_plan', fields },
      };
    }
    case 'authority_letter': {
      const fields = extraction.result.fields;
      return {
        state: {
          ...base,
          docType: 'authority_letter',
          fields: toAuthorityLetterResponseFields(fields),
          flags: prefix(evaluate('authority_letter', fields)),
        },
        input: { index, docType: 'authority_letter', fields },
      };
    }
  }
}

async function readDocument(
  deps: StepDeps,
  doc: { index: number; docType: CompareDocType; file: Express.Multer.File | null },
  blurThreshold: number,
  log: Logger,
): Promise<DocOutcome> {
  try {
    let validated: Awaited<ReturnType<typeof validateFile>> | null = await validateFile(doc.file ?? undefined);
    doc.file = null; // drop our reference to the upload
    let pages: Buffer[] | null = await normalise(validated, { blurThreshold });
    validated = null;
    const extraction = await extract(deps, doc.docType, pages);
    pages = null;
    return { ok: true, ...evaluateDocument(doc.index, extraction) };
  } catch (err) {
    let error: AppError;
    if (err instanceof AppError) error = err;
    else if (err instanceof TimeoutError) error = new AppError('MODEL_FAILURE', { cause: err });
    else {
      log.error({ docIndex: doc.index, errName: err instanceof Error ? err.name : typeof err }, 'document failed');
      error = new AppError('INTERNAL_ERROR', { cause: err });
    }
    return {
      ok: false,
      error,
      state: { index: doc.index, docType: doc.docType, readQuality: 'poor', error: error.code, fields: null, flags: [] },
      input: { index: doc.index, docType: doc.docType, fields: null } as CompareInputDoc,
    };
  }
}

/** Failures that are about our side, not the document: if every document fails this way, the request fails. */
const SERVER_SIDE = new Set(['MODEL_FAILURE', 'INTERNAL_ERROR']);

export function compareRouter(ctx: AppContext): Router {
  const router = Router();
  const { env, model, cache, logger } = ctx;

  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: env.COMPARE_RATE_LIMIT_PER_HOUR,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(errorBody('RATE_LIMITED'));
    },
  });

  router.post('/api/compare', limiter, checkDeclaredSize, uploadAll, async (req, res) => {
    const requestId = String(req.id);
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const body = (req.body ?? {}) as Record<string, unknown>;
    res.locals.lang = bodyLang(req);

    const log = logger.child({ requestId, route: 'compare' });
    const timer = new StepTimer();
    const deadline = new Deadline(env.COMPARE_TIMEOUT_MS);
    const deps = { model, modelTimeoutMs: env.MODEL_TIMEOUT_MS, deadline, log };
    let outcome = 'ok';
    let docTypesForLog: string[] | undefined;
    let docOutcomesForLog: string[] | undefined;

    const run = async (): Promise<CompareResponse> => {
      // 1. Validate the request as a whole. Problems with one file are reported on that document.
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const { lang, documents } = validateCompareRequest(files, body);
      docTypesForLog = documents.map((d) => d.docType);
      delete req.files; // drop our reference to the uploads
      timer.mark('validate');

      // 2. Validate, normalise and extract each document, in parallel.
      const outcomes = await Promise.all(documents.map((doc) => readDocument(deps, doc, env.BLUR_THRESHOLD, log)));
      docOutcomesForLog = outcomes.map((o) => (o.ok ? 'ok' : o.error.code));
      timer.mark('extract');
      if (outcomes.every((o) => !o.ok && SERVER_SIDE.has(o.error.code))) throw new AppError('MODEL_FAILURE');

      // 3. Compare and build the checklist (deterministic).
      const states = outcomes.map((o) => o.state);
      const comparisons = compareDocuments(outcomes.map((o) => o.input));
      const allFlags = states.flatMap((s) => s.flags);
      const checklist = buildCompareChecklist(
        comparisons.filter((c) => c.status === 'mismatch').map((c) => c.id),
        allFlags.map((f) => f.id),
      );
      timer.mark('compare');

      // 4. Explain (falls back to static English copy, never fails the request).
      const explained = await explainCompare(deps, { lang, documents: states, comparisons, checklist });
      timer.mark('explain');
      if (explained.usedFallback) outcome = 'ok_fallback';

      // 5. Cache what /api/explain and /api/message need (never images), then respond.
      const cached: CompareCachedResult = { docType: 'compare', flags: allFlags, documents: states, comparisons, checklist };
      cache.set(requestId, cached);

      const responseDocs = outcomes.map((o, i): CompareDocument => {
        const flags = explained.documents[i]?.flags ?? [];
        const error = o.ok ? null : { code: o.error.code, message: o.error.localizedMessage[explained.lang] };
        // fields and docType always come from the same document, so the pair is valid.
        return { index: o.state.index, docType: o.state.docType, readQuality: o.state.readQuality, error, fields: o.state.fields, flags } as CompareDocument;
      });

      return {
        requestId,
        lang: explained.lang,
        documents: responseDocs,
        comparisons: explained.comparisons,
        summary: explained.summary,
        checklist: explained.checklist,
        disclaimer: DISCLAIMER,
      };
    };

    try {
      const result = await withTimeout(run(), env.COMPARE_TIMEOUT_MS);
      res.json(result);
    } catch (err) {
      outcome = err instanceof AppError ? err.code : err instanceof TimeoutError ? 'MODEL_FAILURE' : 'INTERNAL_ERROR';
      if (err instanceof TimeoutError) throw new AppError('MODEL_FAILURE', { cause: err });
      throw err;
    } finally {
      log.info(
        {
          docTypes: docTypesForLog,
          documents: docOutcomesForLog,
          lang: res.locals.lang,
          steps: timer.steps,
          totalMs: timer.total(),
          outcome,
        },
        'compare finished',
      );
    }
  });

  return router;
}
