import type { Env } from '../env.js';
import { ModelError, type ModelClient } from './model.js';

/**
 * Builds the ModelClient for the configured provider. The provider module (and for Gemini, its SDK)
 * is imported on the first model call, not at startup.
 *
 * A missing API key no longer stops the process before it listens: on Render that shows up only as
 * "no open ports detected". Instead the server starts, logs the problem, and every model call fails
 * fast as a permanent error, which the routes answer with MODEL_FAILURE.
 */

export function keyVarFor(env: Env): 'MODEL_API_KEY' | 'GEMINI_API_KEY' {
  return env.MODEL_PROVIDER === 'meta' ? 'MODEL_API_KEY' : 'GEMINI_API_KEY';
}

export function apiKeyFor(env: Env): string | undefined {
  return env.MODEL_PROVIDER === 'meta' ? env.MODEL_API_KEY : env.GEMINI_API_KEY;
}

/** Defers building the real client until the first call. */
export function lazyModelClient(load: () => Promise<ModelClient>): ModelClient {
  let client: Promise<ModelClient> | undefined;
  return {
    async generateJson(request) {
      client ??= load();
      return (await client).generateJson(request);
    },
  };
}

/** A client that always fails as unauthorised (401 is permanent, so the pipeline does not retry). */
export const missingKeyClient: ModelClient = {
  async generateJson() {
    throw new ModelError('api', 401);
  },
};

export function createModelClient(env: Env): ModelClient {
  const apiKey = apiKeyFor(env);
  if (!apiKey) return missingKeyClient;
  if (env.MODEL_PROVIDER === 'meta') {
    return lazyModelClient(async () => {
      const { createMetaClient } = await import('./meta.js');
      return createMetaClient({ apiKey, modelId: env.MODEL_ID, reasoningEffort: env.MODEL_REASONING_EFFORT });
    });
  }
  return lazyModelClient(async () => {
    const { createGeminiClient } = await import('./gemini.js');
    return createGeminiClient({ apiKey, modelId: env.MODEL_ID, thinkingLevel: env.MODEL_THINKING_LEVEL });
  });
}
