import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMetaClient, toMetaSchema } from '../src/llm/meta.js';
import { ModelError } from '../src/llm/model.js';
import { ExplainOutputSchema } from '../src/schemas/explainOutput.js';
import { SaleExtractionSchema } from '../src/schemas/sale.js';
import { TenancyExtractionSchema } from '../src/schemas/tenancy.js';

/**
 * Runs the Meta client against a local stub of the Chat Completions endpoint, to check the request
 * we send and how every kind of failure is mapped.
 */

type Mode =
  | 'ok'
  | 'content_filter'
  | 'refusal'
  | 'policy_400'
  | 'empty'
  | 'not_json'
  | 'length'
  | 'error_500'
  | 'gateway_504'
  | 'slow';
let mode: Mode = 'ok';
let lastBody: Record<string, any> | undefined;
let lastUrl = '';
let lastAuth = '';
let server: Server;
let baseUrl = '';

const reply = (content: string | null, finish_reason = 'stop', refusal: string | null = null) => ({
  id: 'chatcmpl-1',
  object: 'chat.completion',
  choices: [{ index: 0, finish_reason, message: { role: 'assistant', content, refusal } }],
});

beforeAll(async () => {
  const stub = express();
  stub.use(express.json({ limit: '20mb' }));
  stub.post(/.*/, (req, res) => {
    lastBody = req.body;
    lastUrl = req.url;
    lastAuth = req.headers.authorization ?? '';
    switch (mode) {
      case 'ok':
        return res.json(reply('{"answer": 42}'));
      case 'content_filter':
        return res.json(reply(null, 'content_filter'));
      case 'refusal':
        return res.json(reply(null, 'stop', 'I cannot help with that.'));
      case 'policy_400':
        return res
          .status(400)
          .json({ error: { message: 'Ada Bassey policy', type: 'invalid_request_error', param: null, code: 'content_policy_violation' } });
      case 'empty':
        return res.json(reply('   '));
      case 'not_json':
        return res.json(reply('Sure! Here is the data you asked for: Ada Bassey'));
      case 'length':
        return res.json(reply('{"answer": ', 'length'));
      case 'error_500':
        return res.status(500).json({ error: { message: 'internal', type: 'server_error', param: null, code: null } });
      case 'gateway_504':
        return res.status(504).json({ error: { message: 'timeout', type: 'server_error', param: null, code: 'gateway_timeout' } });
      case 'slow':
        setTimeout(() => res.json(reply('{"late": true}')), 2000).unref();
        return undefined;
    }
  });
  await new Promise<void>((resolve) => {
    server = stub.listen(0, '127.0.0.1', () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

const client = () => createMetaClient({ apiKey: 'test-key', modelId: 'muse-spark-1.3', reasoningEffort: 'low', baseUrl });
const call = (timeoutMs = 5000) =>
  client().generateJson({
    systemInstruction: 'SYSTEM PROMPT',
    parts: [{ text: 'page follows' }, { jpeg: Buffer.from([0xff, 0xd8, 0xff, 0x01]) }],
    schema: ExplainOutputSchema,
    timeoutMs,
  });

async function expectModelError(promise: Promise<unknown>, kind: string, status?: number) {
  const err = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ModelError);
  expect((err as ModelError).kind).toBe(kind);
  if (status !== undefined) expect((err as ModelError).status).toBe(status);
  // The error never carries the model's or the document's text.
  expect((err as Error).message).not.toMatch(/Ada|Sure/);
}

describe('Meta client request', () => {
  it('sends the developer prompt, base64 JPEG image, strict schema and reasoning effort', async () => {
    mode = 'ok';
    await expect(call()).resolves.toEqual({ answer: 42 });
    expect(lastUrl).toBe('/v1/chat/completions');
    expect(lastAuth).toBe('Bearer test-key');
    expect(lastBody?.model).toBe('muse-spark-1.3');
    expect(lastBody?.reasoning_effort).toBe('low');
    expect(lastBody?.store).toBe(false);
    expect(lastBody?.temperature).toBeUndefined();
    expect(lastBody?.messages[0]).toEqual({ role: 'developer', content: 'SYSTEM PROMPT' });
    expect(lastBody?.messages[1].role).toBe('user');
    expect(lastBody?.messages[1].content).toEqual([
      { type: 'text', text: 'page follows' },
      { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/AQ==', detail: 'high' } },
    ]);
    expect(lastBody?.response_format.type).toBe('json_schema');
    expect(lastBody?.response_format.json_schema.strict).toBe(true);
    expect(lastBody?.response_format.json_schema.name).toMatch(/^[\w-]{1,64}$/);
  });
});

describe('strict schema conversion', () => {
  // Meta's strict subset: root is a plain object, every object closed with all keys required, no oneOf/allOf.
  function checkStrict(node: any, path: string, isRoot = false): void {
    expect(node.$schema, path).toBeUndefined();
    expect(node.oneOf, path).toBeUndefined();
    expect(node.allOf, path).toBeUndefined();
    if (isRoot) {
      expect(node.type, path).toBe('object');
      expect(node.anyOf, path).toBeUndefined();
    }
    if (node.properties) {
      expect(node.additionalProperties, path).toBe(false);
      expect([...node.required].sort(), path).toEqual(Object.keys(node.properties).sort());
      for (const [k, v] of Object.entries(node.properties)) checkStrict(v, `${path}.${k}`);
    }
    if (node.items) checkStrict(node.items, `${path}[]`);
    if (node.anyOf) node.anyOf.forEach((s: unknown, i: number) => checkStrict(s, `${path}|${i}`));
  }

  it.each([
    ['tenancy extraction', TenancyExtractionSchema],
    ['sale extraction', SaleExtractionSchema],
    ['explain output', ExplainOutputSchema],
  ] as const)('%s fits the strict subset', (_name, schema) => {
    checkStrict(toMetaSchema(schema), '$', true);
  });

  it('keeps nullable fields as anyOf with null', () => {
    const json = JSON.stringify(toMetaSchema(TenancyExtractionSchema));
    expect(json).toContain('{"type":"null"}');
  });
});

describe('Meta client failure mapping', () => {
  it('content_filter finish is a safety block', async () => {
    mode = 'content_filter';
    await expectModelError(call(), 'blocked');
  });
  it('a refusal is a safety block', async () => {
    mode = 'refusal';
    await expectModelError(call(), 'blocked');
  });
  it('content_policy_violation is a safety block', async () => {
    mode = 'policy_400';
    await expectModelError(call(), 'blocked', 400);
  });
  it('blank content is empty', async () => {
    mode = 'empty';
    await expectModelError(call(), 'empty');
  });
  it('prose instead of JSON is invalid_json', async () => {
    mode = 'not_json';
    await expectModelError(call(), 'invalid_json');
  });
  it('length finish is truncated', async () => {
    mode = 'length';
    await expectModelError(call(), 'truncated');
  });
  it('a 5xx is an api error with its status', async () => {
    mode = 'error_500';
    await expectModelError(call(), 'api', 500);
  });
  it('a 504 gateway_timeout is a timeout', async () => {
    mode = 'gateway_504';
    await expectModelError(call(), 'timeout', 504);
  });
  it('aborts at timeoutMs', async () => {
    mode = 'slow';
    const started = Date.now();
    await expectModelError(call(300), 'timeout');
    expect(Date.now() - started).toBeLessThan(1500);
  });
  it('an unreachable host is a network error', async () => {
    const dead = createMetaClient({ apiKey: 'k', modelId: 'm', baseUrl: 'http://127.0.0.1:1/v1' });
    await expectModelError(
      dead.generateJson({ systemInstruction: 's', parts: [{ text: 'x' }], schema: ExplainOutputSchema, timeoutMs: 3000 }),
      'network',
    );
  });
});
