import dotenv from 'dotenv';
import { createApp, createCache } from './app.js';
import { loadEnv } from './env.js';
import { warmUp } from './lazy.js';
import { apiKeyFor, createModelClient, keyVarFor } from './llm/factory.js';
import { createLogger } from './logger.js';

/**
 * Entry point. Nothing slow runs before listen(): image, PDF and HEIC libraries and the model SDK
 * load lazily, and are warmed up in the background once the port is open.
 */

dotenv.config({ quiet: true });

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const startedAt = Date.now();

if (!apiKeyFor(env)) {
  // Do not exit: a process that dies before binding shows up on Render only as a port scan timeout.
  logger.error(
    `${keyVarFor(env)} is not set (MODEL_PROVIDER=${env.MODEL_PROVIDER}). The server will start, but every analysis will fail with MODEL_FAILURE until the key is added.`,
  );
}

const cache = createCache(env);
const stopSweeper = cache.startSweeper();
const model = createModelClient(env);

const app = createApp({ env, model, cache, logger });
// Render (and most hosts) route to 0.0.0.0:$PORT. Binding to localhost only would fail the port scan.
const HOST = '0.0.0.0';
const server = app.listen(env.PORT, HOST, () => {
  logger.info(
    { host: HOST, port: env.PORT, startupMs: Date.now() - startedAt, provider: env.MODEL_PROVIDER, model: env.MODEL_ID, origins: env.frontendOrigins },
    'readam-api listening',
  );
  // Load the heavy modules now, off the startup path, so the first upload does not pay for them.
  const warmStart = Date.now();
  void warmUp().then((failed) => {
    if (failed.length) logger.error({ failed }, 'some modules failed to load; uploads that need them will fail');
    else logger.info({ warmUpMs: Date.now() - warmStart }, 'image and PDF modules loaded');
  });
});
server.on('error', (err) => {
  logger.fatal({ errName: err.name, code: (err as NodeJS.ErrnoException).code }, 'server failed to listen');
  process.exit(1);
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
