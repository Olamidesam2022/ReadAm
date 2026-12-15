import dotenv from 'dotenv';
import { createApp, createCache } from './app.js';
import { loadEnv } from './env.js';
import { createGeminiClient } from './llm/gemini.js';
import { createMetaClient } from './llm/meta.js';
import type { ModelClient } from './llm/model.js';
import { createLogger } from './logger.js';

dotenv.config({ quiet: true });

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);

const keyVar = env.MODEL_PROVIDER === 'meta' ? 'MODEL_API_KEY' : 'GEMINI_API_KEY';
const apiKey = env.MODEL_PROVIDER === 'meta' ? env.MODEL_API_KEY : env.GEMINI_API_KEY;
if (!apiKey) {
  logger.fatal(`${keyVar} is not set (MODEL_PROVIDER=${env.MODEL_PROVIDER}). Copy .env.example to .env and add a key.`);
  process.exit(1);
}

const cache = createCache(env);
const stopSweeper = cache.startSweeper();
const model: ModelClient =
  env.MODEL_PROVIDER === 'meta'
    ? createMetaClient({ apiKey, modelId: env.MODEL_ID, reasoningEffort: env.MODEL_REASONING_EFFORT })
    : createGeminiClient({ apiKey, modelId: env.MODEL_ID, thinkingLevel: env.MODEL_THINKING_LEVEL });

const app = createApp({ env, model, cache, logger });
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, provider: env.MODEL_PROVIDER, model: env.MODEL_ID, origins: env.frontendOrigins }, 'readam-api listening');
});
// Must outlast REQUEST_TIMEOUT_MS so the app, not the socket, decides when a request has taken too long.
server.requestTimeout = Math.max(env.REQUEST_TIMEOUT_MS, env.COMPARE_TIMEOUT_MS) + 15_000;

process.on('unhandledRejection', (reason) => {
  logger.error({ errName: reason instanceof Error ? reason.name : typeof reason }, 'unhandled rejection');
});

function shutdown(signal: string): void {
  logger.info({ signal }, 'shutting down');
  stopSweeper();
  cache.clear();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
