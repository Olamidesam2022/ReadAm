import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createGeminiClient, ModelError, toGeminiSchema } from '../src/llm/gemini.js';
import { ExplainOutputSchema } from '../src/schemas/explainOutput.js';
import { SaleExtractionSchema } from '../src/schemas/sale.js';
import { TenancyExtractionSchema } from '../src/schemas/tenancy.js';

/**
 * Runs the real @google/genai SDK against a local stub of the Gemini REST API, to check the request
 * we send and how every kind of failure is mapped.
 */

type Mode = 'ok' | 'blocked_prompt' | 'blocked_finish' | 'empty' | 'not_json' | 'error_500' | 'slow' | 'max_tokens';
let mode: Mode = 'ok';
let lastBody: Record<string, any> | undefined;
let lastUrl = '';
let server: Server;
let baseUrl = '';

const reply = (text: string, finishReason = 'STOP') => ({
  candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason }],
});

beforeAll(async () => {
  const stub = express();
  stub.use(express.json({ limit: '20mb' }));
  stub.post(/.*/, (req, res) => {
    lastBody = req.body;
    lastUrl = req.url;
    switch (mode) {
      case 'ok':
        return res.json(reply('{"answer": 42}'));
      case 'blocked_prompt':
        return res.json({ promptFeedback: { blockReason: 'SAFETY' } });
      case 'blocked_finish':
        return res.json(reply('', 'SAFETY'));
      case 'empty':
        return res.json(reply('   '));
      case 'not_json':
        return res.json(reply('Sure! Here is the data you asked for: Ada Bassey'));
      case 'max_tokens':
        return res.json(reply('{"answer": ', 'MAX_TOKENS'));
      case 'error_500':
        return res.status(500).json({ error: { code: 500, message: 'internal', status: 'INTERNAL' } });
      case 'slow':
        setTimeout(() => res.json(reply('{"late": true}')), 2000).unref();
        return undefined;
    }
  });
  await new Promise<void>((resolve) => {
    server = stub.listen(0, '127.0.0.1', () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
});

const client = () => createGeminiClient({ apiKey: 'test-key', modelId: 'gemini-3.8-flash', baseUrl });
const call = (timeoutMs = 5000) =>
  client().generateJson({
    systemInstruction: 'SYSTEM PROMPT',
    parts: [{ text: 'page follows' }, { jpeg: Buffer.from([0xff, 0xd8, 0xff, 0x01]) }],
    schema: ExplainOutputSchema,
    timeoutMs,
  });

async function expectModelError(promise: Promise<unknown>, kind: string) {
  const err = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ModelError);
  expect((err as ModelError).kind).toBe(kind);
  // The error never carries the model's or the document's text.
  expect((err as Error).message).not.toMatch(/Ada|Sure/);
}

describe('Gemini client', () => {
  it('sends images as inlineData, the system prompt, temperature 0, JSON mode and a responseSchema', async () => {
    mode = 'ok';
    await expect(call()).resolves.toEqual({ answer: 42 });

    expect(lastUrl).toContain('gemini-3.8-flash:generateContent');
    expect(lastBody?.systemInstruction?.parts?.[0]?.text).toBe('SYSTEM PROMPT');
    const parts = lastBody?.contents?.[0]?.parts;
    expect(parts?.[1]?.inlineData).toEqual({ mimeType: 'image/jpeg', data: Buffer.from([0xff, 0xd8, 0xff, 0x01]).toString('base64') });
    expect(lastBody?.generationConfig?.temperature).toBe(0);
    expect(lastBody?.generationConfig?.responseMimeType).toBe('application/json');
    expect(lastBody?.generationConfig?.responseSchema?.type).toBe('OBJECT');
  });

  it.each([
    ['blocked_prompt', 'blocked'],
    ['blocked_finish', 'blocked'],
    ['empty', 'empty'],
    ['not_json', 'invalid_json'],
    ['max_tokens', 'truncated'],
    ['error_500', 'api'],
  ] as const)('maps %s to ModelError(%s)', async (m, kind) => {
    mode = m;
    await expectModelError(call(), kind);
  });

  it('aborts a call that runs over its timeout', async () => {
    mode = 'slow';
    const started = Date.now();
    await expectModelError(call(300), 'timeout');
    expect(Date.now() - started).toBeLessThan(1500);
  });
});

describe('Zod -> Gemini responseSchema', () => {
  it('converts the tenancy extraction schema', () => {
    const s = toGeminiSchema(TenancyExtractionSchema);
    expect(s.type).toBe('OBJECT');
    expect(s.propertyOrdering).toEqual(['readQuality', 'looksLikeChosenType', 'fields', 'keyDates']);
    // keyDates is optional: the model may leave it out, and then the Key dates card is hidden.
    expect(s.required).toEqual(['readQuality', 'looksLikeChosenType', 'fields']);
    expect(s.properties?.keyDates?.items?.properties?.type?.enum).toContain('tenancy_end');
    expect(s.properties?.readQuality).toMatchObject({ type: 'STRING', enum: ['good', 'poor', 'unreadable'] });
    const landlord = s.properties?.fields?.properties?.landlord;
    expect(landlord?.required).toEqual(['value', 'confidence', 'sourceText']);
    expect(landlord?.properties?.value).toMatchObject({ type: 'STRING', nullable: true });
    expect(landlord?.properties?.confidence).toMatchObject({ type: 'NUMBER', minimum: 0, maximum: 1 });
    expect(landlord?.description).toMatch(/landlord/i);
  });

  it('converts nullable enums and booleans in the sale schema', () => {
    const s = toGeminiSchema(SaleExtractionSchema);
    const docKind = s.properties?.fields?.properties?.docKind;
    expect(docKind?.properties?.value).toMatchObject({ type: 'STRING', enum: ['receipt', 'deed'], nullable: true });
    expect(s.properties?.fields?.properties?.governorConsentMentioned?.type).toBe('BOOLEAN');
  });

  it('converts arrays in the explain schema', () => {
    const s = toGeminiSchema(ExplainOutputSchema);
    expect(s.properties?.flags?.type).toBe('ARRAY');
    expect(s.properties?.flags?.items?.required).toEqual(['id', 'title', 'explanation']);
  });
});
