import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { AppContext } from '../app.js';
import { AppError, errorBody, langOrDefault, MESSAGES } from '../errors.js';
import { draftMessage } from '../pipeline/message.js';
import { Deadline, StepTimer } from '../pipeline/timeout.js';
import { MessageRequest } from '../schemas/contract.js';

/**
 * POST /api/message: JSON { requestId, flagIds, recipient, channel, tone, lang } -> { subject, body }.
 * Drafts a message about flags from an earlier /api/analyze or /api/compare result. The user edits
 * and sends it themselves. 400 for empty or unknown flag ids, 410 when the result has expired.
 */
export function messageRouter(ctx: AppContext): Router {
  const router = Router();
  const { env, model, cache, logger } = ctx;

  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: env.MESSAGE_RATE_LIMIT_PER_HOUR,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(errorBody('RATE_LIMITED'));
    },
  });

  router.post('/api/message', limiter, express.json({ limit: '16kb' }), async (req, res) => {
    const raw = (req.body ?? {}) as Record<string, unknown>;
    res.locals.lang = langOrDefault(raw.lang);

    const parsed = MessageRequest.safeParse(raw);
    if (!parsed.success) throw new AppError('BAD_REQUEST', { message: MESSAGES.messageBody });
    const body = parsed.data;
    res.locals.requestId = body.requestId;
    res.setHeader('X-Request-Id', body.requestId);

    const cached = cache.get(body.requestId);
    if (!cached) throw new AppError('REQUEST_EXPIRED');

    const log = logger.child({ requestId: body.requestId, route: 'message' });
    const timer = new StepTimer();
    let outcome = 'ok';
    try {
      const deps = { model, modelTimeoutMs: env.MODEL_TIMEOUT_MS, deadline: new Deadline(env.REQUEST_TIMEOUT_MS), log };
      const result = await draftMessage(deps, cached, body);
      timer.mark('message');
      res.json(result);
    } catch (err) {
      outcome = err instanceof AppError ? err.code : 'INTERNAL_ERROR';
      throw err;
    } finally {
      // Options and counts only: never the message text.
      log.info(
        {
          docType: cached.docType,
          lang: body.lang,
          channel: body.channel,
          tone: body.tone,
          recipient: body.recipient,
          flagCount: body.flagIds.length,
          steps: timer.steps,
          totalMs: timer.total(),
          outcome,
        },
        'message finished',
      );
    }
  });

  return router;
}
