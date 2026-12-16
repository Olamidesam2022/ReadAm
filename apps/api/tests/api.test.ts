import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { ModelError } from '../src/llm/model.js';
import { AnalyzeResponse, DISCLAIMER, ErrorResponse, ExplainResponse } from '../src/schemas/contract.js';
import { buildTestApp, makeJpeg, makePdf, makePng, modelDown, payloadOf } from './helpers.js';
import { saleExtraction, sampleATenancyFields, sampleCSaleFields, tenancyExtraction } from './samples.js';

let jpeg: Buffer;
beforeAll(async () => {
  jpeg = await makeJpeg();
});

const analyze = (app: Parameters<typeof request>[0], file: Buffer | null, fields: Record<string, string> = {}) => {
  let req = request(app).post('/api/analyze');
  if (file) req = req.attach('file', file, 'my-lease.jpg');
  for (const [k, v] of Object.entries({ docType: 'tenancy', lang: 'en', ...fields })) req = req.field(k, v);
  return req;
};

function expectError(res: request.Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(ErrorResponse.parse(res.body).error.code).toBe(code);
}

describe('GET /health', () => {
  it('returns ok', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('POST /api/analyze: success', () => {
  it('returns the full section 7 result for a tenancy photo', async () => {
    const { app, cache, model } = buildTestApp();
    const res = await analyze(app, jpeg);

    expect(res.status).toBe(200);
    const body = AnalyzeResponse.parse(res.body);
    expect(body.docType).toBe('tenancy');
    expect(body.lang).toBe('en');
    expect(body.readQuality).toBe('good');
    expect(body.disclaimer).toBe(DISCLAIMER);
    expect(res.headers['x-request-id']).toBe(body.requestId);
    expect(res.headers['cache-control']).toBe('no-store');

    expect(body.flags.map((f) => [f.id, f.severity, f.missing])).toEqual([
      ['T-RENT-DISCRETION', 'high', false],
      ['T-NOTICE-MISSING', 'high', true],
    ]);
    expect(body.flags[0]?.quote).toBe('rent may be reviewed by the Landlord from time to time');
    expect(body.flags[1]?.quote).toBeNull();
    expect(body.flags.every((f) => f.explanation.trim().endsWith('?'))).toBe(true);
    // Flag-linked items come first, in flag order.
    expect(body.checklist.slice(0, 2).map((c) => c.id)).toEqual(['C-1', 'C-2']);
    expect(body.checklist[1]?.text).toBe('Ask for a written notice clause before you sign.');
    // The land registry line is for land documents only.
    expect(body.checklist.some((c) => /land registry/i.test(c.text))).toBe(false);

    if (body.docType !== 'tenancy') throw new Error('expected tenancy');
    expect(body.fields.landlord).toEqual({ value: 'Mr A. Okon', confidence: 0.92 });
    expect(body.fields.noticePeriod).toEqual({ value: null, confidence: 0 });
    expect(body.fields.signatures).toEqual({ landlord: true, tenant: true, witness: true });

    // Cached for /api/explain, without any image data.
    const cached = cache.get(body.requestId);
    expect(cached?.flags.map((f) => f.id)).toEqual(['T-RENT-DISCRETION', 'T-NOTICE-MISSING']);
    expect(JSON.stringify(cached)).not.toMatch(/base64|jpeg/i);

    // One extract call with the image as JPEG, one explain call.
    expect(model.calls).toHaveLength(2);
    expect(model.calls[0]?.parts.filter((p) => 'jpeg' in p)).toHaveLength(1);
  });

  it('returns a sale result', async () => {
    const { app } = buildTestApp({ model: { extract: [saleExtraction(sampleCSaleFields())] } });
    const res = await analyze(app, jpeg, { docType: 'sale' });
    expect(res.status).toBe(200);
    const body = AnalyzeResponse.parse(res.body);
    expect(body.flags.map((f) => f.id)).toEqual(['S-SELLER-CAPACITY', 'S-PROPERTY-VAGUE', 'S-TITLE-NOT-REFERENCED']);
    expect(body.checklist.at(-1)?.text).toMatch(/confirm with your state land registry\.$/);
  });

  it('accepts a PNG and a multi-page PDF, sending every page in order', async () => {
    const { app, model } = buildTestApp();
    expect((await analyze(app, await makePng())).status).toBe(200);

    const res = await analyze(app, makePdf(3));
    expect(res.status).toBe(200);
    const lastExtract = model.calls.filter((c) => c.parts.some((p) => 'jpeg' in p)).at(-1);
    const pageLabels = lastExtract?.parts.flatMap((p) => ('text' in p && p.text.startsWith('--- Document page') ? [p.text] : []));
    expect(pageLabels).toEqual([
      '--- Document page 1 of 3 (data) ---',
      '--- Document page 2 of 3 (data) ---',
      '--- Document page 3 of 3 (data) ---',
    ]);
  });

  it('reports poor read quality without failing', async () => {
    const { app } = buildTestApp({ model: { extract: [tenancyExtraction(sampleATenancyFields(), 'poor')] } });
    const res = await analyze(app, jpeg);
    expect(res.status).toBe(200);
    expect(res.body.readQuality).toBe('poor');
  });

  it('answers in Pidgin when lang is pcm', async () => {
    const { app } = buildTestApp();
    const res = await analyze(app, jpeg, { lang: 'pcm' });
    expect(res.status).toBe(200);
    expect(res.body.lang).toBe('pcm');
    expect(res.body.summary).toBe('Dis na tenancy agreement.');
  });
});

describe('POST /api/analyze: validation order and errors', () => {
  it('415 BAD_FILE_TYPE when no file is sent', async () => {
    const { app } = buildTestApp();
    expectError(await analyze(app, null), 415, 'BAD_FILE_TYPE');
  });

  it('415 BAD_FILE_TYPE for an empty file', async () => {
    const { app } = buildTestApp();
    expectError(await analyze(app, Buffer.alloc(0)), 415, 'BAD_FILE_TYPE');
  });

  it('415 BAD_FILE_TYPE when the content is not an image or PDF, whatever the extension', async () => {
    const { app } = buildTestApp();
    const res = await analyze(app, Buffer.from('just some text pretending to be a jpg'));
    expectError(res, 415, 'BAD_FILE_TYPE');
    expect(res.body.error.message).toBe('This file type is not supported. Use JPG, PNG or PDF.');
    expect(res.body.error.retryable).toBe(false);
    expect(typeof res.body.requestId).toBe('string');
  });

  it('415 BAD_FILE_TYPE for a corrupt image with valid magic bytes', async () => {
    const { app } = buildTestApp();
    const corrupt = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7)]);
    expectError(await analyze(app, corrupt), 415, 'BAD_FILE_TYPE');
  });

  it('413 FILE_TOO_LARGE over 10 MB', async () => {
    const { app } = buildTestApp();
    const big = Buffer.concat([jpeg.subarray(0, 4), Buffer.alloc(10 * 1024 * 1024 + 10)]);
    expectError(await analyze(app, big), 413, 'FILE_TOO_LARGE');
  });

  it('413 FILE_TOO_LARGE above the 12 MB upload cap', async () => {
    const { app } = buildTestApp();
    const huge = Buffer.concat([jpeg.subarray(0, 4), Buffer.alloc(13 * 1024 * 1024)]);
    expectError(await analyze(app, huge), 413, 'FILE_TOO_LARGE');
  });

  it('413 FILE_TOO_LARGE with a page message for a PDF over 4 pages', async () => {
    const { app } = buildTestApp();
    const res = await analyze(app, makePdf(5));
    expectError(res, 413, 'FILE_TOO_LARGE');
    expect(res.body.error.message).toMatch(/4 pages/);
  });

  it('400 BAD_REQUEST for docType or lang outside the enums', async () => {
    const { app } = buildTestApp();
    expectError(await analyze(app, jpeg, { docType: 'survey' }), 400, 'BAD_REQUEST');
    expectError(await analyze(app, jpeg, { lang: 'fr' }), 400, 'BAD_REQUEST');
  });

  it('checks the file type before the docType enum', async () => {
    const { app } = buildTestApp();
    expectError(await analyze(app, Buffer.from('not a file'), { docType: 'survey' }), 415, 'BAD_FILE_TYPE');
  });

  it('localises error messages to Pidgin', async () => {
    const { app } = buildTestApp();
    const res = await analyze(app, Buffer.from('not a file'), { lang: 'pcm' });
    expect(res.body.error.message).toBe('We no fit read this kind file. Use JPG, PNG or PDF.');
  });

  it('422 UNREADABLE_IMAGE when the model reports unreadable', async () => {
    const extraction = { ...tenancyExtraction(sampleATenancyFields()), readQuality: 'unreadable' };
    const { app } = buildTestApp({ model: { extract: [extraction] } });
    const res = await analyze(app, jpeg);
    expectError(res, 422, 'UNREADABLE_IMAGE');
    expect(res.body.error.retryable).toBe(true);
  });

  it('422 WRONG_DOC_TYPE when the document does not match the chosen type', async () => {
    const extraction = { ...tenancyExtraction(sampleATenancyFields()), looksLikeChosenType: false };
    const { app } = buildTestApp({ model: { extract: [extraction] } });
    expectError(await analyze(app, jpeg), 422, 'WRONG_DOC_TYPE');
  });

  it('502 MODEL_FAILURE when the model is down, after one retry', async () => {
    const { app, model } = buildTestApp({ model: { extract: [modelDown()] } });
    const res = await analyze(app, jpeg);
    expectError(res, 502, 'MODEL_FAILURE');
    expect(model.counters.extract).toBe(2);
  });

  it('502 MODEL_FAILURE when the output fails the schema twice', async () => {
    const { app, model } = buildTestApp({ model: { extract: [{ readQuality: 'good', fields: 'nope' }] } });
    expectError(await analyze(app, jpeg), 502, 'MODEL_FAILURE');
    expect(model.counters.extract).toBe(2);
  });

  it('recovers when the first extraction is invalid and the retry is valid', async () => {
    const { app } = buildTestApp({
      model: { extract: [new ModelError('invalid_json'), tenancyExtraction(sampleATenancyFields())] },
    });
    expect((await analyze(app, jpeg)).status).toBe(200);
  });

  it('does not retry a safety block', async () => {
    const { app, model } = buildTestApp({ model: { extract: [new ModelError('blocked')] } });
    expectError(await analyze(app, jpeg), 502, 'MODEL_FAILURE');
    expect(model.counters.extract).toBe(1);
  });

  it('does not retry a permanent config error (unknown model, bad key) and logs its status', async () => {
    const { app, model, logLines } = buildTestApp({ model: { extract: [new ModelError('api', 404)] } });
    expectError(await analyze(app, jpeg), 502, 'MODEL_FAILURE');
    expect(model.counters.extract).toBe(1);
    expect(logLines.some((l) => l.includes('"status":404'))).toBe(true);
  });

  it('502 MODEL_FAILURE when the whole request runs past REQUEST_TIMEOUT_MS', async () => {
    const { app } = buildTestApp({ env: { REQUEST_TIMEOUT_MS: '400', MODEL_TIMEOUT_MS: '400' }, model: { delayMs: 1500 } });
    expectError(await analyze(app, jpeg), 502, 'MODEL_FAILURE');
  });

  it('429 RATE_LIMITED after RATE_LIMIT_PER_HOUR requests, with Retry-After', async () => {
    const { app } = buildTestApp({ env: { RATE_LIMIT_PER_HOUR: '2' } });
    await analyze(app, null);
    await analyze(app, null);
    const res = await analyze(app, jpeg);
    expectError(res, 429, 'RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });
});

describe('explain step fallback', () => {
  it('uses the static English copy when only the explain step fails', async () => {
    const { app, model } = buildTestApp({ model: { explain: [modelDown()] } });
    const res = await analyze(app, jpeg, { lang: 'en' });
    expect(res.status).toBe(200);
    const body = AnalyzeResponse.parse(res.body);
    expect(body.lang).toBe('en');
    expect(body.flags.map((f) => f.title)).toEqual(['Landlord can raise rent at will', 'No notice period stated']);
    expect(body.flags.every((f) => f.explanation.endsWith('?"'))).toBe(true);
    expect(body.summary).toMatch(/^This is a tenancy agreement between Mr A. Okon and Ada Bassey/);
    expect(model.counters.explain).toBe(2);
  });

  it('uses the static Pidgin copy for summary, flags and checklist when Pidgin was asked for', async () => {
    const { app } = buildTestApp({ model: { explain: [modelDown()] } });
    const body = AnalyzeResponse.parse((await analyze(app, jpeg, { lang: 'pcm' })).body);
    expect(body.lang).toBe('pcm');
    expect(body.summary).toMatch(/^Dis na tenancy agreement between Mr A. Okon and Ada Bassey/);
    expect(body.flags.map((f) => f.title)).toEqual(['Landlord fit raise rent anyhow', 'Notice period no dey']);
    expect(body.flags.every((f) => f.explanation.includes('Ask am: "') && f.explanation.endsWith('?"'))).toBe(true);
    expect(body.checklist[1]?.text).toBe('Ask for notice clause wey dem write down before you sign.');
    expect(body.checklist.some((c) => /land registry/i.test(c.text))).toBe(false); // tenancy: no registry line
  });

  it('rejects Pidgin output that is still in English, and falls back to Pidgin copy', async () => {
    const english = (req: Parameters<typeof payloadOf>[0]) => {
      const p = payloadOf<{ flags: Array<{ id: string; defaultTitle: string }>; checklist: Array<{ id: string; text: string }> }>(req, 'analysis');
      return { summary: 'This is a tenancy.', flags: p.flags.map((f) => ({ id: f.id, title: f.defaultTitle, explanation: 'Why?' })), checklist: p.checklist };
    };
    const { app, model } = buildTestApp({ model: { explain: [english] } });
    const body = AnalyzeResponse.parse((await analyze(app, jpeg, { lang: 'pcm' })).body);
    expect(model.counters.explain).toBe(2);
    expect(body.lang).toBe('pcm');
    expect(body.flags[0]?.title).toBe('Landlord fit raise rent anyhow');
  });

  it('rejects model output that drops a flag, and falls back', async () => {
    const dropped = { summary: 'x', flags: [{ id: 'T-NOTICE-MISSING', title: 't', explanation: 'e?' }], checklist: [] };
    const { app } = buildTestApp({ model: { explain: [dropped] } });
    const body = AnalyzeResponse.parse((await analyze(app, jpeg)).body);
    expect(body.flags.map((f) => f.id)).toEqual(['T-RENT-DISCRETION', 'T-NOTICE-MISSING']);
    expect(body.flags[0]?.title).toBe('Landlord can raise rent at will');
  });
});

describe('POST /api/explain', () => {
  it('re-runs only the explain step and returns the same flag ids in Pidgin', async () => {
    const { app, model } = buildTestApp();
    const first = AnalyzeResponse.parse((await analyze(app, jpeg)).body);
    const extractCalls = model.counters.extract;

    const res = await request(app).post('/api/explain').send({ requestId: first.requestId, lang: 'pcm' });
    expect(res.status).toBe(200);
    const body = ExplainResponse.parse(res.body);
    expect(body.requestId).toBe(first.requestId);
    expect(body.lang).toBe('pcm');
    expect(body.flags.map((f) => f.id)).toEqual(first.flags.map((f) => f.id));
    expect(body.flags.map((f) => f.quote)).toEqual(first.flags.map((f) => f.quote));
    expect(body.flags[0]?.title).toMatch(/\(pcm\)$/);
    expect(body.checklist.map((c) => c.id)).toEqual(first.checklist.map((c) => c.id));
    expect(model.counters.extract).toBe(extractCalls); // no new extraction
  });

  it('410 REQUEST_EXPIRED for an unknown or expired requestId', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/explain').send({ requestId: 'gone123', lang: 'en' });
    expectError(res, 410, 'REQUEST_EXPIRED');
    expect(res.body.requestId).toBe('gone123');
  });

  it('400 BAD_REQUEST for a malformed body', async () => {
    const { app } = buildTestApp();
    expectError(await request(app).post('/api/explain').send({ requestId: 'abc' }), 400, 'BAD_REQUEST');
    expectError(await request(app).post('/api/explain').send({ requestId: 'abc', lang: 'yo' }), 400, 'BAD_REQUEST');
    expectError(
      await request(app).post('/api/explain').set('Content-Type', 'application/json').send('{"requestId":'),
      400,
      'BAD_REQUEST',
    );
  });
});

describe('cross-cutting', () => {
  it('allows CORS only from FRONTEND_ORIGIN', async () => {
    const { app } = buildTestApp();
    const ok = await request(app).get('/health').set('Origin', 'https://readam.example');
    expect(ok.headers['access-control-allow-origin']).toBe('https://readam.example');
    const other = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('sets security headers', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('returns JSON 404 for unknown routes', async () => {
    const { app } = buildTestApp();
    expectError(await request(app).get('/api/nothing'), 404, 'NOT_FOUND');
  });

  it('never writes document text, names or file names to the logs', async () => {
    const { app, logLines } = buildTestApp();
    const first = await analyze(app, jpeg);
    await request(app).post('/api/explain').send({ requestId: first.body.requestId, lang: 'pcm' });
    await analyze(app, Buffer.from('Ada Bassey secret text'));

    const logs = logLines.join('\n');
    expect(logs).toContain(first.body.requestId);
    expect(logs).toMatch(/"steps":\{"validate":\d+/);
    for (const secret of ['Ada Bassey', 'Okon', 'Ikot Ekpene', 'from time to time', '600,000', 'my-lease.jpg', 'secret text']) {
      expect(logs).not.toContain(secret);
    }
  });

  it('handles 10 concurrent analyses', async () => {
    const { app } = buildTestApp({ model: { delayMs: 50 } });
    const started = Date.now();
    const results = await Promise.all(Array.from({ length: 10 }, () => analyze(app, jpeg)));
    expect(results.map((r) => r.status)).toEqual(Array(10).fill(200));
    expect(new Set(results.map((r) => r.body.requestId)).size).toBe(10);
    expect(Date.now() - started).toBeLessThan(45_000);
  });
});
