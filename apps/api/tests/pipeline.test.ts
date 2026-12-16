import { describe, expect, it } from 'vitest';
import { ResultCache } from '../src/cache.js';
import { loadEnv } from '../src/env.js';
import { fallbackSummary, postValidate, type ExplainInput } from '../src/pipeline/explain.js';
import { blurScore, normalise } from '../src/pipeline/normalise.js';
import { Deadline } from '../src/pipeline/timeout.js';
import { buildChecklist } from '../src/rules/checklists.js';
import { evaluate } from '../src/rules/engine.js';
import { toSaleResponseFields, toTenancyResponseFields } from '../src/schemas/contract.js';
import type { ExplainOutput } from '../src/schemas/explainOutput.js';
import { makeJpeg } from './helpers.js';
import { cleanTenancyFields, sampleATenancyFields, sampleCSaleFields } from './samples.js';
import sharp from 'sharp';

function sampleInput(): ExplainInput {
  const fields = sampleATenancyFields();
  const flags = evaluate('tenancy', fields);
  return {
    docType: 'tenancy',
    lang: 'en',
    fields: toTenancyResponseFields(fields),
    flags,
    checklist: buildChecklist('tenancy', flags.map((f) => f.id)),
  };
}

function goodOutput(input: ExplainInput): ExplainOutput {
  return {
    summary: 'You are renting a flat.',
    flags: input.flags.map((f) => ({ id: f.id, title: 'Title', explanation: 'Why it matters. Can we fix it?' })),
    checklist: input.checklist.map((c) => ({ id: c.id, text: c.text })),
  };
}

describe('explain post-validation', () => {
  it('accepts output that keeps every rule', () => {
    const input = sampleInput();
    expect(postValidate(goodOutput(input), input)).toBeNull();
  });

  it.each<[string, (o: ExplainOutput) => ExplainOutput]>([
    ['flag_set_changed', (o) => ({ ...o, flags: o.flags.slice(1) })],
    ['flag_set_changed', (o) => ({ ...o, flags: [...o.flags.slice(1), { id: 'T-MADE-UP', title: 't', explanation: 'e?' }] })],
    ['duplicate_flag', (o) => ({ ...o, flags: [...o.flags, o.flags[0]!] })],
    ['checklist_changed', (o) => ({ ...o, checklist: o.checklist.slice(1) })],
    ['missing_question', (o) => ({ ...o, flags: o.flags.map((f) => ({ ...f, explanation: 'No question here.' })) })],
    ['banned_wording', (o) => ({ ...o, summary: 'This agreement is illegal.' })],
    ['banned_wording', (o) => ({ ...o, flags: o.flags.map((f) => ({ ...f, title: 'Invalid clause' })) })],
  ])('rejects %s', (reason, mutate) => {
    const input = sampleInput();
    expect(postValidate(mutate(goodOutput(input)), input)).toBe(reason);
  });

  it('requires the land registry line for a sale, but not for a tenancy', () => {
    const fields = sampleCSaleFields();
    const flags = evaluate('sale', fields);
    const sale: ExplainInput = {
      docType: 'sale',
      lang: 'en',
      fields: toSaleResponseFields(fields),
      flags,
      checklist: buildChecklist('sale', flags.map((f) => f.id)),
    };
    const dropLast = (o: ExplainOutput) => ({
      ...o,
      checklist: o.checklist.map((c, i, all) => (i === all.length - 1 ? { ...c, text: 'Check with someone.' } : c)),
    });
    expect(postValidate(goodOutput(sale), sale)).toBeNull();
    expect(postValidate(dropLast(goodOutput(sale)), sale)).toBe('registry_line_missing');
    const tenancy = sampleInput();
    expect(postValidate(dropLast(goodOutput(tenancy)), tenancy)).toBeNull();
  });

  it('rejects Pidgin output whose checklist and titles are still the English input', () => {
    const input = { ...sampleInput(), lang: 'pcm' as const };
    const out = goodOutput(input);
    out.flags = out.flags.map((f) => ({ ...f, title: f.id === 'T-RENT-DISCRETION' ? 'Landlord can raise rent at will' : 'No notice period stated' }));
    expect(postValidate(out, input)).toBe('not_translated');
    out.checklist = out.checklist.map((c) => ({ ...c, text: `${c.text} (pcm)` }));
    expect(postValidate(out, input)).toBeNull();
  });

  it('accepts a question followed by a closing quote', () => {
    const input = sampleInput();
    const out = goodOutput(input);
    out.flags = out.flags.map((f) => ({ ...f, explanation: 'Ask: "Can we fix it?"' }));
    expect(postValidate(out, input)).toBeNull();
  });
});

describe('fallback summary', () => {
  it('uses only extracted fields', () => {
    expect(fallbackSummary(sampleInput())).toBe(
      'This is a tenancy agreement between Mr A. Okon and Ada Bassey for 2-bedroom flat, 14 Ikot Ekpene Rd, Calabar. ' +
        'The rent is NGN 600,000 per year. The tenancy is for 1 year, starting 1st January 2027. ' +
        'We found 2 points to check before you sign, 2 of them high priority.',
    );
  });

  it('says so when there are no flags', () => {
    const fields = cleanTenancyFields();
    const input: ExplainInput = {
      docType: 'tenancy',
      lang: 'en',
      fields: toTenancyResponseFields(fields),
      flags: [],
      checklist: buildChecklist('tenancy', []),
    };
    expect(fallbackSummary(input)).toMatch(/did not find any major red flags/);
  });
});

describe('contract field mapping', () => {
  it('reports low-confidence values as null, keeping the confidence', () => {
    const fields = { ...cleanTenancyFields(), tenant: { value: 'Ini?', confidence: 0.2, sourceText: 'Ini?' } };
    expect(toTenancyResponseFields(fields).tenant).toEqual({ value: null, confidence: 0.2 });
  });
});

describe('normalise', () => {
  it('caps the long edge at 2000 px and outputs JPEG', async () => {
    const big = await makeJpeg(3000, 1500);
    const [page] = await normalise({ kind: 'jpeg', buffer: big, pageCount: 1 }, { blurThreshold: 0 });
    const meta = await sharp(page!).metadata();
    expect(meta.format).toBe('jpeg');
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(2000);
  });

  it('applies EXIF rotation', async () => {
    const rotated = await sharp(await makeJpeg(400, 200)).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const [page] = await normalise({ kind: 'jpeg', buffer: rotated, pageCount: 1 }, { blurThreshold: 0 });
    const meta = await sharp(page!).metadata();
    expect([meta.width, meta.height]).toEqual([200, 400]);
  });

  it('scores a blurred photo lower than a sharp one, and rejects it when the check is on', async () => {
    const crisp = await makeJpeg(800, 600);
    const blurred = await sharp(crisp).blur(12).jpeg().toBuffer();
    expect(await blurScore(blurred)).toBeLessThan(await blurScore(crisp));
    const threshold = (await blurScore(blurred)) + 1;
    await expect(normalise({ kind: 'jpeg', buffer: blurred, pageCount: 1 }, { blurThreshold: threshold })).rejects.toMatchObject({
      code: 'UNREADABLE_IMAGE',
    });
  });
});

describe('ResultCache', () => {
  it('expires entries after the TTL', () => {
    let now = 0;
    const cache = new ResultCache<string>(600_000, 10, () => now);
    cache.set('a', 'x');
    now = 599_999;
    expect(cache.get('a')).toBe('x');
    now = 600_000;
    expect(cache.get('a')).toBeUndefined();
  });

  it('evicts the oldest entry past the cap', () => {
    const cache = new ResultCache<number>(60_000, 3);
    for (let i = 1; i <= 4; i++) cache.set(`k${i}`, i);
    expect(cache.size).toBe(3);
    expect(cache.get('k1')).toBeUndefined();
    expect(cache.get('k4')).toBe(4);
  });

  it('purges expired entries in bulk', () => {
    let now = 0;
    const cache = new ResultCache<number>(1000, 10, () => now);
    cache.set('a', 1);
    cache.set('b', 2);
    now = 5000;
    expect(cache.purgeExpired()).toBe(2);
    expect(cache.size).toBe(0);
  });
});

describe('Deadline and env', () => {
  it('caps each call by the time left in the request', () => {
    let now = 0;
    const d = new Deadline(45_000, () => now);
    expect(d.callTimeout(25_000)).toBe(25_000);
    now = 30_000;
    expect(d.callTimeout(25_000)).toBe(15_000);
    expect(d.allows(5_000)).toBe(true);
    now = 44_000;
    expect(d.allows(5_000)).toBe(false);
  });

  it('loads PRD defaults and treats empty values as unset', () => {
    const env = loadEnv({ MODEL_API_KEY: '', GEMINI_API_KEY: '', MODEL_ID: '' });
    expect(env).toMatchObject({
      MODEL_PROVIDER: 'meta',
      MODEL_ID: 'muse-spark-1.3',
      MODEL_REASONING_EFFORT: 'low',
      RATE_LIMIT_PER_HOUR: 10,
      RESULT_TTL_SECONDS: 600,
      MODEL_TIMEOUT_MS: 25_000,
      REQUEST_TIMEOUT_MS: 45_000,
      RESULT_CACHE_MAX: 500,
    });
    expect(env.GEMINI_API_KEY).toBeUndefined();
    expect(env.MODEL_API_KEY).toBeUndefined();
  });

  it('defaults MODEL_ID per provider and lets MODEL_ID override it', () => {
    expect(loadEnv({ MODEL_PROVIDER: 'gemini' }).MODEL_ID).toBe('gemini-3.8-flash');
    expect(loadEnv({ MODEL_PROVIDER: 'meta', MODEL_ID: 'muse-spark-1.2' }).MODEL_ID).toBe('muse-spark-1.2');
    expect(() => loadEnv({ MODEL_PROVIDER: 'openai' })).toThrow(/MODEL_PROVIDER/);
  });

  it('rejects invalid numbers', () => {
    expect(() => loadEnv({ PORT: 'eighty' })).toThrow(/PORT/);
  });
});
