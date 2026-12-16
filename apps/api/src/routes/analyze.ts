import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import multer from 'multer';
import { AppError, errorBody, langOrDefault } from '../errors.js';
import { uploadError } from '../uploadErrors.js';
import type { AppContext } from '../app.js';
import { explain, type ExplainInput } from '../pipeline/explain.js';
import { extract } from '../pipeline/extract.js';
import { toKeyDates } from '../pipeline/keyDates.js';
import { normalise } from '../pipeline/normalise.js';
import { Deadline, StepTimer, TimeoutError, withTimeout } from '../pipeline/timeout.js';
import { MAX_FILE_BYTES, validateAnalyzeFields, validateFile } from '../pipeline/validate.js';
import { buildChecklist } from '../rules/checklists.js';
import { evaluate } from '../rules/engine.js';
import {
  DISCLAIMER,
  toSaleResponseFields,
  toTenancyResponseFields,
  type AnalyzeResponse,
} from '../schemas/contract.js';

/**
 * POST /api/analyze: multipart { file, docType, lang } -> the full result (PRD main section 7).
 * The real limit is MAX_FILE_MB (10 MB) and 4 PDF pages, checked in validate.ts. The upload is
 * accepted up to 12 MB so the magic-byte check can run before the size check, in the order the
 * backend tab requires. 10 MB fits a phone photo (a 12 MP JPEG is about 2 to 6 MB, a HEIC about
 * half that, and the web app shrinks photos to about 2 MB first) and a 4-page scanned PDF.
 * Form limits: one file, 2 short text fields (docType, lang) with room to spare.
 */
export const UPLOAD_HARD_LIMIT = MAX_FILE_BYTES + 2 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: UPLOAD_HARD_LIMIT, files: 1, fields: 10, fieldSize: 1024, parts: 12 },
}).single('file');

const uploadOnce: RequestHandler = (req, res, next) => {
  upload(req, res, (err: unknown) => {
    if (!err) return next();
    res.locals.lang = langOrDefault((req.body as Record<string, unknown> | undefined)?.lang);
    return next(uploadError(err, 'analyze'));
  });
};

export function analyzeRouter(ctx: AppContext): Router {
  const router = Router();
  const { env, model, cache, logger } = ctx;

  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: env.RATE_LIMIT_PER_HOUR,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(errorBody('RATE_LIMITED'));
    },
  });

  router.post('/api/analyze', limiter, uploadOnce, async (req, res) => {
    const requestId = String(req.id);
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const body = (req.body ?? {}) as Record<string, unknown>;
    res.locals.lang = langOrDefault(body.lang);

    const log = logger.child({ requestId, route: 'analyze' });
    const timer = new StepTimer();
    const deadline = new Deadline(env.REQUEST_TIMEOUT_MS);
    const deps = { model, modelTimeoutMs: env.MODEL_TIMEOUT_MS, deadline, log };
    let outcome = 'ok';
    let docTypeForLog: string | undefined;

    const run = async (): Promise<AnalyzeResponse> => {
      // 1. Validate, in the required order.
      let validated: Awaited<ReturnType<typeof validateFile>> | null = await validateFile(req.file);
      const { docType, lang } = validateAnalyzeFields(body);
      docTypeForLog = docType;
      delete req.file; // drop our reference to the upload
      timer.mark('validate');

      // 2. Normalise to JPEG pages.
      let pages: Buffer[] | null = await normalise(validated, { blurThreshold: env.BLUR_THRESHOLD });
      validated = null;
      timer.mark('normalise');

      // 3. Extract. Images are released as soon as extraction ends.
      const extraction = await extract(deps, docType, pages);
      pages = null;
      timer.mark('extract');

      // 4. Evaluate with the rule engine.
      const keyDates = toKeyDates(extraction.result.keyDates);
      let input: ExplainInput;
      if (extraction.docType === 'tenancy') {
        const flags = evaluate('tenancy', extraction.result.fields);
        input = {
          docType: 'tenancy',
          lang,
          fields: toTenancyResponseFields(extraction.result.fields),
          flags,
          checklist: buildChecklist('tenancy', flags.map((f) => f.id)),
          ...(keyDates ? { keyDates } : {}),
        };
      } else {
        const flags = evaluate('sale', extraction.result.fields);
        input = {
          docType: 'sale',
          lang,
          fields: toSaleResponseFields(extraction.result.fields),
          flags,
          checklist: buildChecklist('sale', flags.map((f) => f.id)),
          ...(keyDates ? { keyDates } : {}),
        };
      }
      timer.mark('evaluate');

      // 5. Explain (falls back to static English copy, never fails the request).
      const explained = await explain(deps, input);
      timer.mark('explain');
      if (explained.usedFallback) outcome = 'ok_fallback';

      // 6. Cache fields and fired flags (never images) for /api/explain, then respond.
      cache.set(requestId, input);

      const readQuality = extraction.result.readQuality === 'poor' ? ('poor' as const) : ('good' as const);
      const rest = {
        summary: explained.summary,
        flags: explained.flags,
        checklist: explained.checklist,
        ...(explained.keyDates ? { keyDates: explained.keyDates } : {}),
        disclaimer: DISCLAIMER,
      };
      return input.docType === 'tenancy'
        ? { requestId, docType: 'tenancy', lang: explained.lang, readQuality, fields: input.fields, ...rest }
        : { requestId, docType: 'sale', lang: explained.lang, readQuality, fields: input.fields, ...rest };
    };

    try {
      const result = await withTimeout(run(), env.REQUEST_TIMEOUT_MS);
      res.json(result);
    } catch (err) {
      outcome = err instanceof AppError ? err.code : err instanceof TimeoutError ? 'MODEL_FAILURE' : 'INTERNAL_ERROR';
      if (err instanceof TimeoutError) throw new AppError('MODEL_FAILURE', { cause: err });
      throw err;
    } finally {
      log.info(
        { docType: docTypeForLog, lang: res.locals.lang, steps: timer.steps, totalMs: timer.total(), outcome },
        'analyze finished',
      );
    }
  });

  return router;
}

