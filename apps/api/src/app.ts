import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { nanoid } from 'nanoid';
import { pinoHttp } from 'pino-http';
import type { Logger } from 'pino';
import { ResultCache } from './cache.js';
import { trustProxyValue, type Env } from './env.js';
import { AppError, errorBody, MESSAGES, type Lang } from './errors.js';
import type { ModelClient } from './llm/model.js';
import type { CompareDocState } from './pipeline/compareExplain.js';
import type { ExplainInput } from './pipeline/explain.js';
import type { ComparisonResult } from './rules/compare.js';
import type { FiredFlag } from './rules/engine.js';
import type { ChecklistItem } from './schemas/contract.js';
import { analyzeRouter } from './routes/analyze.js';
import { compareRouter } from './routes/compare.js';
import { explainRouter } from './routes/explain.js';
import { messageRouter } from './routes/message.js';

/**
 * What /api/explain and /api/message need from an earlier result: fields, fired flags, checklist,
 * key dates and comparison verdicts. Never images.
 */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type SingleCachedResult = DistributiveOmit<ExplainInput, 'lang'>;
export type CompareCachedResult = {
  docType: 'compare';
  /** Every document's flags in one list, ids prefixed with the document ("d0:..."). */
  flags: FiredFlag[];
  documents: CompareDocState[];
  comparisons: ComparisonResult[];
  checklist: ChecklistItem[];
};
export type CachedResult = SingleCachedResult | CompareCachedResult;

export type AppContext = {
  env: Env;
  model: ModelClient;
  cache: ResultCache<CachedResult>;
  logger: Logger;
};

export function createCache(env: Env): ResultCache<CachedResult> {
  return new ResultCache<CachedResult>(env.RESULT_TTL_SECONDS * 1000, env.RESULT_CACHE_MAX);
}

export function createApp(ctx: AppContext): express.Express {
  const { env, logger } = ctx;
  const app = express();

  app.set('trust proxy', trustProxyValue(env.TRUST_PROXY));
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      logger,
      genReqId: () => nanoid(12),
      // Method, path and status only: no headers, no query, no body.
      serializers: {
        req: (req: { method?: string; url?: string; id?: unknown }) => ({
          id: req.id,
          method: req.method,
          path: req.url?.split('?')[0],
        }),
        res: (res: { statusCode?: number }) => ({ statusCode: res.statusCode }),
      },
      autoLogging: { ignore: (req) => req.url === '/health' },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
    }),
  );

  // The frontend calls this API cross-site (Vercel to Render), so resources must be cross-origin readable.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.frontendOrigins,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
      exposedHeaders: ['Retry-After', 'X-Request-Id', 'RateLimit', 'RateLimit-Policy'],
      maxAge: 600,
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Results are personal: never let a browser or proxy cache them.
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use(analyzeRouter(ctx));
  app.use(compareRouter(ctx));
  app.use(explainRouter(ctx));
  app.use(messageRouter(ctx));

  app.use((_req, res) => {
    res.status(404).json(errorBody('NOT_FOUND'));
  });

  const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    const lang: Lang = res.locals.lang === 'pcm' ? 'pcm' : 'en';
    const requestId = typeof res.locals.requestId === 'string' ? res.locals.requestId : undefined;

    let appError: AppError;
    if (err instanceof AppError) {
      appError = err;
    } else if (typeof err === 'object' && err !== null && 'type' in err && typeof err.type === 'string' && err.type.startsWith('entity.')) {
      // body-parser: malformed JSON, too large, wrong encoding.
      appError = new AppError('BAD_REQUEST', { message: MESSAGES.explainBody });
    } else {
      appError = new AppError('INTERNAL_ERROR');
    }

    // Only names and codes: error messages can echo document text (JSON.parse, for one).
    const errName = err instanceof Error ? err.name : typeof err;
    const cause = err instanceof Error && err.cause instanceof Error ? err.cause.name : undefined;
    const level = appError.status >= 500 ? 'error' : 'info';
    logger[level]({ requestId, code: appError.code, reason: appError.reason, status: appError.status, errName, cause, path: req.path }, 'request failed');

    if (res.headersSent) return;
    res.status(appError.status).json(errorBody(appError.code, lang, requestId, appError.localizedMessage, appError.reason));
  };
  app.use(errorHandler);

  return app;
}
