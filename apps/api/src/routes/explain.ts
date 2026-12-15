import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AppContext } from '../app.js';
import { AppError, errorBody, langOrDefault, MESSAGES } from '../errors.js';
import { explainCompare } from '../pipeline/compareExplain.js';
import { explain } from '../pipeline/explain.js';
import { Deadline, StepTimer } from '../pipeline/timeout.js';
import { LangSchema } from '../schemas/fields.js';
import type { CompareExplainResponse, ExplainResponse } from '../schemas/contract.js';

/**
 * POST /api/explain: JSON { requestId, lang }. Re-runs only the explain step on the cached
 * fields and fired flags (the language toggle, FR-10). 410 if the result has expired.
 * Accepts a requestId from /api/analyze or /api/compare; the response shape follows the source.
 */

const ExplainBody = z.object({
  requestId: z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  lang: LangSchema,
});

export function explainRouter(ctx: AppContext): Router {
  const router = Router();
  const { env, model, cache, logger } = ctx;

  // Not in the PRD: a looser limit, because each call still costs a model call.
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: env.EXPLAIN_RATE_LIMIT_PER_HOUR,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(errorBody('RATE_LIMITED'));
    },
  });

  router.post('/api/explain', limiter, express.json({ limit: '16kb' }), async (req, res) => {
    const raw = (req.body ?? {}) as Record<string, unknown>;
    res.locals.lang = langOrDefault(raw.lang);

    const parsed = ExplainBody.safeParse(raw);
    if (!parsed.success) throw new AppError('BAD_REQUEST', { message: MESSAGES.explainBody });
    const { requestId, lang } = parsed.data;
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const cached = cache.get(requestId);
    if (!cached) throw new AppError('REQUEST_EXPIRED');

    const log = logger.child({ requestId, route: 'explain' });
    const timer = new StepTimer();
    const deps = { model, modelTimeoutMs: env.MODEL_TIMEOUT_MS, deadline: new Deadline(env.REQUEST_TIMEOUT_MS), log };

    if (cached.docType === 'compare') {
      const { flags: _all, docType: _kind, ...rest } = cached;
      const explained = await explainCompare(deps, { ...rest, lang });
      timer.mark('explain');
      log.info(
        { docType: 'compare', lang, steps: timer.steps, totalMs: timer.total(), outcome: explained.usedFallback ? 'ok_fallback' : 'ok' },
        'explain finished',
      );
      const text = ({ id, title, explanation }: { id: string; title: string; explanation: string }) => ({ id, title, explanation });
      const documents = explained.documents.map((d) => ({ index: d.index, flags: d.flags.map(text) }));
      const body: CompareExplainResponse = {
        requestId,
        lang: explained.lang,
        summary: explained.summary,
        checklist: explained.checklist,
        comparisons: explained.comparisons.map(text),
        documents,
        flags: documents.flatMap((d) => d.flags),
      };
      res.json(body);
      return;
    }

    const explained = await explain(deps, { ...cached, lang });
    timer.mark('explain');
    log.info(
      { docType: cached.docType, lang, steps: timer.steps, totalMs: timer.total(), outcome: explained.usedFallback ? 'ok_fallback' : 'ok' },
      'explain finished',
    );

    const body: ExplainResponse = {
      requestId,
      lang: explained.lang,
      summary: explained.summary,
      flags: explained.flags,
      checklist: explained.checklist,
      ...(explained.keyDates ? { keyDates: explained.keyDates.map(({ id, label }) => ({ id, label })) } : {}),
    };
    res.json(body);
  });

  return router;
}
