import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createModelClient, lazyModelClient, missingKeyClient } from '../src/llm/factory.js';
import { ModelError, type ModelClient } from '../src/llm/model.js';
import { warmUp } from '../src/lazy.js';
import { buildTestApp, makeJpeg, testEnv } from './helpers.js';

describe('startup (task: listen within seconds)', () => {
  it('a missing key gives a client that fails fast as a permanent 401, instead of exiting', async () => {
    const env = testEnv({ GEMINI_API_KEY: '', MODEL_PROVIDER: 'gemini' });
    const client = createModelClient(env);
    expect(client).toBe(missingKeyClient);
    await expect(client.generateJson({} as never)).rejects.toMatchObject({ kind: 'api', status: 401 });
  });

  it('does not build the provider client until the first call', async () => {
    let built = 0;
    const real: ModelClient = { generateJson: async () => ({ ok: true }) };
    const client = lazyModelClient(async () => {
      built++;
      return real;
    });
    expect(built).toBe(0);
    await client.generateJson({} as never);
    await client.generateJson({} as never);
    expect(built).toBe(1);
  });

  it('loads every heavy module on warm-up', async () => {
    expect(await warmUp()).toEqual([]);
  });

  it('answers MODEL_FAILURE (not a crash) when the key is missing', async () => {
    const { app, model } = buildTestApp({ model: { extract: [new ModelError('api', 401)] } });
    const res = await request(app)
      .post('/api/analyze')
      .attach('file', await makeJpeg(), 'lease.jpg')
      .field('docType', 'tenancy')
      .field('lang', 'en');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('MODEL_FAILURE');
    expect(model.counters.extract).toBe(1); // permanent: no retry
  });
});
