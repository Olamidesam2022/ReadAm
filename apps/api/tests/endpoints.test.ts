import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { ModelError, type GenerateJsonRequest } from '../src/llm/model.js';
import { REGISTRY_LINE } from '../src/rules/checklists.js';
import {
  AnalyzeResponse,
  CompareExplainResponse,
  CompareResponse,
  ErrorResponse,
  ExplainResponse,
  MessageResponse,
} from '../src/schemas/contract.js';
import { buildTestApp, extractByType, makeJpeg, payloadOf, validMessageReply } from './helpers.js';
import {
  authorityLetterExtraction,
  cleanAuthorityLetterFields,
  cleanSaleFields,
  cleanSurveyPlanFields,
  saleExtraction,
  sampleATenancyFields,
  surveyPlanExtraction,
  t,
  tenancyExtraction,
} from './samples.js';

let jpeg: Buffer;
beforeAll(async () => {
  jpeg = await makeJpeg();
});

type App = Parameters<typeof request>[0];

function expectError(res: request.Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(ErrorResponse.parse(res.body).error.code).toBe(code);
}

const analyze = (app: App, fields: Record<string, string> = {}) => {
  let req = request(app).post('/api/analyze').attach('file', jpeg, 'lease.jpg');
  for (const [k, v] of Object.entries({ docType: 'tenancy', lang: 'en', ...fields })) req = req.field(k, v);
  return req;
};

const compare = (
  app: App,
  docs: Array<{ docType: string; file?: Buffer }>,
  options: { lang?: string; brackets?: boolean } = {},
) => {
  const fileField = options.brackets ? 'files[]' : 'files';
  const typeField = options.brackets ? 'docTypes[]' : 'docTypes';
  let req = request(app).post('/api/compare');
  docs.forEach((d, i) => {
    req = req.attach(fileField, d.file ?? jpeg, `doc-${i}.jpg`).field(typeField, d.docType);
  });
  return req.field('lang', options.lang ?? 'en');
};

const message = (app: App, body: Record<string, unknown>) =>
  request(app)
    .post('/api/message')
    .send({ recipient: 'landlord', channel: 'whatsapp', tone: 'polite', lang: 'en', ...body });

/** A sale, a survey plan and an authority letter that all describe the same plot. */
const consistentSet = () =>
  extractByType({
    sale: saleExtraction(cleanSaleFields()),
    survey_plan: surveyPlanExtraction(cleanSurveyPlanFields()),
    authority_letter: authorityLetterExtraction(cleanAuthorityLetterFields()),
  });

const withKeyDates = (keyDates: unknown) => ({ ...tenancyExtraction(sampleATenancyFields()), keyDates });

// ---------------------------------------------------------------------------

describe('POST /api/analyze: keyDates', () => {
  const dates = [
    { type: 'tenancy_end', label: 'Tenancy ends', date: '2027-12-31', rawText: 'for a term of 1 year', confidence: 0.9 },
    { type: 'rent_due', label: 'Next rent due', date: '2027-13-01', rawText: 'rent payable yearly in advance', confidence: 0.5 },
  ];

  it('returns key dates with server ids, and null for a date that is not real', async () => {
    const { app, cache } = buildTestApp({ model: { extract: [withKeyDates(dates)] } });
    const res = await analyze(app);
    expect(res.status).toBe(200);
    const body = AnalyzeResponse.parse(res.body);
    expect(body.keyDates).toEqual([
      { id: 'kd-1', label: 'Tenancy ends', type: 'tenancy_end', date: '2027-12-31', rawText: 'for a term of 1 year', confidence: 0.9 },
      { id: 'kd-2', label: 'Next rent due', type: 'rent_due', date: null, rawText: 'rent payable yearly in advance', confidence: 0.5 },
    ]);
    // keyDates comes after checklist and before disclaimer.
    expect(Object.keys(res.body).slice(-2)).toEqual(['keyDates', 'disclaimer']);
    const cached = cache.get(body.requestId);
    expect(cached && cached.docType !== 'compare' ? cached.keyDates?.length : -1).toBe(2);
  });

  it('translates the labels, and /api/explain returns them as { id, label }', async () => {
    const { app } = buildTestApp({ model: { extract: [withKeyDates(dates)] } });
    const first = AnalyzeResponse.parse((await analyze(app, { lang: 'pcm' })).body);
    expect(first.keyDates?.map((k) => k.label)).toEqual(['Tenancy ends (pcm)', 'Next rent due (pcm)']);

    const res = await request(app).post('/api/explain').send({ requestId: first.requestId, lang: 'en' });
    expect(res.status).toBe(200);
    expect(ExplainResponse.parse(res.body).keyDates).toEqual([
      { id: 'kd-1', label: 'Tenancy ends' },
      { id: 'kd-2', label: 'Next rent due' },
    ]);
  });

  it('returns [] when the document has no dates, and leaves keyDates out when the model did not report them', async () => {
    const empty = buildTestApp({ model: { extract: [withKeyDates([])] } });
    expect((await analyze(empty.app)).body.keyDates).toEqual([]);

    const absent = buildTestApp();
    const res = await analyze(absent.app);
    expect(res.status).toBe(200);
    expect('keyDates' in res.body).toBe(false);
    const explained = await request(absent.app).post('/api/explain').send({ requestId: res.body.requestId, lang: 'en' });
    expect('keyDates' in explained.body).toBe(false);
  });

  it('falls back to the static labels if the model drops a key date (Pidgin when Pidgin was asked for)', async () => {
    const { app } = buildTestApp({
      model: {
        extract: [withKeyDates(dates)],
        explain: [
          (req: GenerateJsonRequest) => {
            const p = payloadOf<{ flags: Array<{ id: string; defaultTitle: string }>; checklist: Array<{ id: string; text: string }> }>(req, 'analysis');
            return {
              summary: 'Dis na tenancy.',
              flags: p.flags.map((f) => ({ id: f.id, title: f.defaultTitle, explanation: 'Ask: why?' })),
              checklist: p.checklist,
              keyDates: [{ id: 'kd-1', label: 'Tenancy go end' }],
            };
          },
        ],
      },
    });
    const body = AnalyzeResponse.parse((await analyze(app, { lang: 'pcm' })).body);
    expect(body.lang).toBe('pcm');
    expect(body.keyDates?.map((k) => k.label)).toEqual(['Tenancy go end', 'Rent go due']);
  });
});

// ---------------------------------------------------------------------------

describe('POST /api/compare: success', () => {
  it('compares a sale, a survey plan and an authority letter', async () => {
    const { app, cache, model } = buildTestApp({ model: { extract: [consistentSet()] } });
    const res = await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }, { docType: 'authority_letter' }]);

    expect(res.status).toBe(200);
    const body = CompareResponse.parse(res.body);
    expect(res.headers['x-request-id']).toBe(body.requestId);
    expect(body.documents.map((d) => [d.index, d.docType, d.error])).toEqual([
      [0, 'sale', null],
      [1, 'survey_plan', null],
      [2, 'authority_letter', null],
    ]);
    expect(body.comparisons.map((c) => [c.id, c.status])).toEqual([
      ['cmp-seller', 'match'],
      ['cmp-authority', 'match'],
      ['cmp-owner', 'match'],
      ['cmp-location', 'match'],
      ['cmp-plot-size', 'match'],
    ]);
    expect(body.comparisons[0]?.title).toBe('Name of the seller, landlord or owner');
    expect(body.checklist.at(-1)?.text).toBe(REGISTRY_LINE);

    // Three extractions (one per document, each with its own prompt) and one explain call.
    expect(model.counters).toMatchObject({ extract: 3, compareExplain: 1 });
    expect(new Set(model.calls.map((c) => c.systemInstruction)).size).toBe(4);

    const cached = cache.get(body.requestId);
    expect(cached?.docType).toBe('compare');
    expect(JSON.stringify(cached)).not.toMatch(/base64|jpeg/i);
  });

  it('reports mismatches and prefixes flag ids with the document position', async () => {
    const extract = extractByType({
      sale: saleExtraction({ ...cleanSaleFields(), titleReference: { value: null, confidence: 0, sourceText: null } }),
      survey_plan: surveyPlanExtraction({ ...cleanSurveyPlanFields(), ownerName: t('Okon Estate Ltd'), plotSize: t('450.00 sq. metres') }),
    });
    const { app } = buildTestApp({ model: { extract: [extract] } });
    const res = await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }, { docType: 'sale' }]);

    expect(res.status).toBe(200);
    const body = CompareResponse.parse(res.body);
    // The same type twice: ids stay unique across the response.
    expect(body.documents[0]?.flags.map((f) => f.id)).toEqual(['d0:S-TITLE-NOT-REFERENCED']);
    expect(body.documents[2]?.flags.map((f) => f.id)).toEqual(['d2:S-TITLE-NOT-REFERENCED']);
    expect(body.documents[0]?.flags[0]?.explanation.endsWith('?')).toBe(true);

    const byId = Object.fromEntries(body.comparisons.map((c) => [c.id, c]));
    expect(byId['cmp-seller']).toMatchObject({ status: 'mismatch', severity: 'high' });
    expect(byId['cmp-plot-size']).toMatchObject({ status: 'mismatch', severity: 'high' });
    expect(byId['cmp-plot-size']?.values.map((v) => v.value)).toEqual(['648 square metres', '450.00 sq. metres', '648 square metres']);
    expect(body.checklist[0]?.text).toMatch(/names on the documents are different/);
  });

  it('accepts the files[] and docTypes[] spellings, and answers in Pidgin', async () => {
    const { app } = buildTestApp({ model: { extract: [consistentSet()] } });
    const res = await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }], { brackets: true, lang: 'pcm' });
    expect(res.status).toBe(200);
    const body = CompareResponse.parse(res.body);
    expect(body.lang).toBe('pcm');
    expect(body.summary).toBe('Dis na comparison.');
  });

  it('still answers 200 when one document cannot be read, with that document’s error set', async () => {
    const extract = extractByType({
      sale: saleExtraction(cleanSaleFields()),
      survey_plan: { ...surveyPlanExtraction(cleanSurveyPlanFields()), readQuality: 'unreadable' },
    });
    const { app } = buildTestApp({ model: { extract: [extract] } });
    const res = await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }], { lang: 'pcm' });

    expect(res.status).toBe(200);
    const body = CompareResponse.parse(res.body);
    expect(body.documents[0]?.error).toBeNull();
    expect(body.documents[1]).toMatchObject({
      docType: 'survey_plan',
      readQuality: 'poor',
      fields: null,
      flags: [],
      error: { code: 'UNREADABLE_IMAGE', message: 'The picture no clear reach to read. Abeg snap am again.' },
    });
    expect(body.comparisons.every((c) => c.status === 'unverifiable')).toBe(true);
  });

  it('reports a file problem on that document only', async () => {
    const { app } = buildTestApp({ model: { extract: [consistentSet()] } });
    const res = await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan', file: Buffer.from('not an image at all') }]);
    expect(res.status).toBe(200);
    expect(CompareResponse.parse(res.body).documents[1]?.error?.code).toBe('BAD_FILE_TYPE');
  });

  it('uses the static English copy when the explain step fails, keeping every id', async () => {
    const { app } = buildTestApp({ model: { extract: [consistentSet()], compareExplain: [{ summary: 'x', flags: [], comparisons: [], checklist: [] }] } });
    const res = await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }], { lang: 'pcm' });
    const body = CompareResponse.parse(res.body);
    expect(body.lang).toBe('en');
    expect(body.summary).toMatch(/^We compared 2 documents\. The details we could compare agree\./);
    expect(body.comparisons.map((c) => c.id)).toEqual(['cmp-seller', 'cmp-location', 'cmp-plot-size']);
  });

  it('rejects explain output that accuses anyone of fraud', async () => {
    const { app } = buildTestApp({
      model: {
        extract: [consistentSet()],
        compareExplain: [
          (req: GenerateJsonRequest) => {
            const p = payloadOf<{ comparisons: Array<{ id: string }>; checklist: Array<{ id: string; text: string }> }>(req, 'comparison');
            return {
              summary: 'These papers look forged.',
              flags: [],
              comparisons: p.comparisons.map((c) => ({ id: c.id, title: 'x', explanation: 'x' })),
              checklist: p.checklist,
            };
          },
        ],
      },
    });
    const body = CompareResponse.parse((await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }])).body);
    expect(body.summary).not.toMatch(/forged/);
  });
});

describe('POST /api/compare: errors', () => {
  it('400 BAD_REQUEST for fewer than 2 files, a missing type, or an unknown type', async () => {
    const { app } = buildTestApp();
    expectError(await compare(app, [{ docType: 'sale' }]), 400, 'BAD_REQUEST');
    expectError(
      await request(app).post('/api/compare').attach('files', jpeg, 'a.jpg').attach('files', jpeg, 'b.jpg').field('docTypes', 'sale').field('lang', 'en'),
      400,
      'BAD_REQUEST',
    );
    expectError(await compare(app, [{ docType: 'sale' }, { docType: 'deed_poll' }]), 400, 'BAD_REQUEST');
    expectError(await compare(app, [{ docType: 'sale' }, { docType: 'sale' }], { lang: 'fr' }), 400, 'BAD_REQUEST');
  });

  it('413 TOO_MANY_FILES for more than 4 files', async () => {
    const { app } = buildTestApp();
    const res = await compare(app, Array.from({ length: 5 }, () => ({ docType: 'sale' })));
    expectError(res, 413, 'TOO_MANY_FILES');
  });

  it('413 TOTAL_SIZE_EXCEEDED over 25 MB in total', async () => {
    const { app } = buildTestApp();
    const big = Buffer.alloc(9 * 1024 * 1024, 1);
    const res = await compare(app, [{ docType: 'sale', file: big }, { docType: 'sale', file: big }, { docType: 'sale', file: big }]);
    expectError(res, 413, 'TOTAL_SIZE_EXCEEDED');
  });

  it('502 MODEL_FAILURE when every document fails on our side', async () => {
    const { app } = buildTestApp({ model: { extract: [new ModelError('api', 503)] } });
    expectError(await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }]), 502, 'MODEL_FAILURE');
  });

  it('429 RATE_LIMITED after COMPARE_RATE_LIMIT_PER_HOUR requests', async () => {
    const { app } = buildTestApp({ env: { COMPARE_RATE_LIMIT_PER_HOUR: '1' } });
    await compare(app, [{ docType: 'sale' }]);
    expectError(await compare(app, [{ docType: 'sale' }]), 429, 'RATE_LIMITED');
  });
});

// ---------------------------------------------------------------------------

describe('POST /api/explain: compare results', () => {
  it('re-explains a comparison in Pidgin, by document and as one flat list', async () => {
    const extract = extractByType({
      sale: saleExtraction({ ...cleanSaleFields(), titleReference: { value: null, confidence: 0, sourceText: null } }),
      survey_plan: surveyPlanExtraction(cleanSurveyPlanFields()),
    });
    const { app } = buildTestApp({ model: { extract: [extract] } });
    const first = CompareResponse.parse((await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }])).body);

    const res = await request(app).post('/api/explain').send({ requestId: first.requestId, lang: 'pcm' });
    expect(res.status).toBe(200);
    const body = CompareExplainResponse.parse(res.body);
    expect(body.summary).toBe('Dis na comparison.');
    expect(body.comparisons.map((c) => c.id)).toEqual(first.comparisons.map((c) => c.id));
    expect(body.documents).toEqual([
      { index: 0, flags: [{ id: 'd0:S-TITLE-NOT-REFERENCED', title: 'No title document or survey plan mentioned (pcm)', explanation: expect.stringMatching(/\?$/) }] },
      { index: 1, flags: [] },
    ]);
    expect(body.flags.map((f) => f.id)).toEqual(['d0:S-TITLE-NOT-REFERENCED']);
    expect(body.checklist.map((c) => c.id)).toEqual(first.checklist.map((c) => c.id));
  });
});

// ---------------------------------------------------------------------------

describe('POST /api/message', () => {
  it('drafts a WhatsApp message about the chosen flags, with no subject', async () => {
    const { app, model } = buildTestApp();
    const analyzed = AnalyzeResponse.parse((await analyze(app)).body);
    const res = await message(app, { requestId: analyzed.requestId, flagIds: ['T-NOTICE-MISSING'] });

    expect(res.status).toBe(200);
    const body = MessageResponse.parse(res.body);
    expect(body.subject).toBeNull();
    expect(body.body).toMatch(/^Hello Mr A\. Okon\. How much notice/);

    // Only the chosen flag is sent, and never the user's own name (the tenant).
    const sent = payloadOf<{ topics: Array<{ id: string }> }>(model.calls.at(-1)!, 'request');
    expect(sent.topics.map((t) => t.id)).toEqual(['T-NOTICE-MISSING']);
    expect(JSON.stringify(sent)).not.toMatch(/Ada Bassey/);
  });

  it('adds a subject for email, and drafts in Pidgin', async () => {
    const { app } = buildTestApp();
    const analyzed = AnalyzeResponse.parse((await analyze(app)).body);
    const res = await message(app, { requestId: analyzed.requestId, flagIds: ['T-RENT-DISCRETION'], channel: 'email', lang: 'pcm' });
    expect(res.status).toBe(200);
    expect(MessageResponse.parse(res.body).subject).toBe('Questions about the agreement');
  });

  it('accepts flag and comparison ids from a /api/compare result', async () => {
    const extract = extractByType({
      sale: saleExtraction({ ...cleanSaleFields(), titleReference: { value: null, confidence: 0, sourceText: null } }),
      survey_plan: surveyPlanExtraction({ ...cleanSurveyPlanFields(), plotSize: t('450.00 sq. metres') }),
    });
    const { app } = buildTestApp({ model: { extract: [extract] } });
    const compared = CompareResponse.parse((await compare(app, [{ docType: 'sale' }, { docType: 'survey_plan' }])).body);
    const res = await message(app, {
      requestId: compared.requestId,
      flagIds: ['d0:S-TITLE-NOT-REFERENCED', 'cmp-plot-size'],
      recipient: 'seller',
      channel: 'sms',
    });
    expect(res.status).toBe(200);
    expect(MessageResponse.parse(res.body).body).toMatch(/title document.*plot size/s);
  });

  it('400 BAD_REQUEST for empty or unknown flag ids, or a bad option', async () => {
    const { app } = buildTestApp();
    const analyzed = AnalyzeResponse.parse((await analyze(app)).body);
    expectError(await message(app, { requestId: analyzed.requestId, flagIds: [] }), 400, 'BAD_REQUEST');
    expectError(await message(app, { requestId: analyzed.requestId, flagIds: ['S-SIG-SELLER'] }), 400, 'BAD_REQUEST');
    expectError(await message(app, { requestId: analyzed.requestId, flagIds: ['T-NOTICE-MISSING'], channel: 'telegram' }), 400, 'BAD_REQUEST');
  });

  it('410 REQUEST_EXPIRED for an unknown requestId', async () => {
    const { app } = buildTestApp();
    expectError(await message(app, { requestId: 'gone123', flagIds: ['T-NOTICE-MISSING'] }), 410, 'REQUEST_EXPIRED');
  });

  it('retries a draft with banned wording or contact details, then 502 MODEL_FAILURE', async () => {
    const accusing = { subject: null, body: 'This clause is illegal.' };
    const phone = { subject: null, body: 'Call me on 0803 123 4567.' };

    const recovers = buildTestApp({ model: { message: [accusing, validMessageReply] } });
    const a = AnalyzeResponse.parse((await analyze(recovers.app)).body);
    expect((await message(recovers.app, { requestId: a.requestId, flagIds: ['T-NOTICE-MISSING'] })).status).toBe(200);
    expect(recovers.model.counters.message).toBe(2);

    const fails = buildTestApp({ model: { message: [phone] } });
    const b = AnalyzeResponse.parse((await analyze(fails.app)).body);
    expectError(await message(fails.app, { requestId: b.requestId, flagIds: ['T-NOTICE-MISSING'] }), 502, 'MODEL_FAILURE');
    expect(fails.model.counters.message).toBe(2);
  });

  it('never logs the message text', async () => {
    const { app, logLines } = buildTestApp();
    const analyzed = AnalyzeResponse.parse((await analyze(app)).body);
    await message(app, { requestId: analyzed.requestId, flagIds: ['T-NOTICE-MISSING'] });
    expect(logLines.join('\n')).not.toMatch(/How much notice|Okon/);
    expect(logLines.some((l) => l.includes('"message finished"'))).toBe(true);
  });
});
