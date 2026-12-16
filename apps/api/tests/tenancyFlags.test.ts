import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { separateAdvanceFromDuration } from '../src/pipeline/extract.js';
import { evaluate, listFallbackFlagIds } from '../src/rules/engine.js';
import { flagCopy } from '../src/rules/flagCopy.js';
import { REGISTRY_LINE } from '../src/rules/checklists.js';
import { AnalyzeResponse, CompareResponse } from '../src/schemas/contract.js';
import type { TenancyFields } from '../src/schemas/tenancy.js';
import { buildTestApp, extractByType, makeJpeg, payloadOf } from './helpers.js';
import {
  cleanSaleFields,
  cleanSurveyPlanFields,
  cleanTenancyFields,
  none,
  saleExtraction,
  surveyPlanExtraction,
  t,
  tenancyExtraction,
} from './samples.js';

const ids = (f: TenancyFields) => evaluate('tenancy', f).map((x) => x.id);

/** An agreement with most of the serious problems in the task list, as the model would extract it. */
function badAgreement(): TenancyFields {
  return {
    ...cleanTenancyFields(),
    property: t('a room in the compound'),
    duration: t('one (1) year', 'for a term of one (1) year'),
    advancePayment: t('two (2) years rent', 'two (2) years rent payable in advance'),
    depositClause: t('The caution deposit is non-refundable and may be used by the landlord for any purpose.'),
    repairsClause: t('The Tenant shall repair all existing defects and bear the cost of structural repairs.'),
    feesClause: t('Agency fee 15%, legal fee 10% and a development levy of N50,000.'),
    paymentClause: t('All rent shall be paid in cash to the caretaker.'),
    entryClause: t('The landlord may enter the premises at any time without notice.'),
    terminationClause: t('The landlord may terminate this tenancy at any time without refund of rent.'),
    noticePeriod: none(),
    landlordNoticePeriod: t("seven (7) days' notice"),
    tenantNoticePeriod: t("three (3) months' notice"),
    renewalClause: t('The tenancy shall automatically renew at the prevailing rent determined by the landlord.'),
    disputeClause: t('The tenant waives the right to go to court or any tribunal over this agreement.'),
    restrictionsClause: t('No visitors after 8pm. The tenant shall not cook inside the room.'),
    utilitiesClause: t('The tenant shall pay all outstanding electricity bills left by the previous tenant.'),
  };
}

describe('new tenancy flags', () => {
  it('a bad agreement raises every serious flag, each with a quote from the document', () => {
    const flags = evaluate('tenancy', badAgreement());
    expect(flags.map((f) => f.id)).toEqual([
      'T-PROPERTY-VAGUE',
      'T-ADVANCE-EXCESSIVE',
      'T-CONTRADICTION',
      'T-AUTO-RENEW',
      'T-NOTICE-SHORT',
      'T-NOTICE-UNEQUAL',
      'T-DEPOSIT-NONREFUNDABLE',
      'T-FEES-EXCESSIVE',
      'T-NO-RECEIPT',
      'T-REPAIRS-STRUCTURAL',
      'T-ENTRY-NO-NOTICE',
      'T-TERMINATION-FORFEIT',
      'T-RIGHTS-WAIVED',
      'T-RESTRICTIONS-UNUSUAL',
      'T-PRIOR-BILLS',
    ]);
    const corpus = JSON.stringify(badAgreement());
    for (const f of flags) {
      expect(f.quote, f.id).not.toBeNull();
      expect(corpus).toContain(f.quote);
    }
  });

  it('works out advance rent from an amount when no period is written', () => {
    const f = { ...cleanTenancyFields(), advancePayment: t('N1,200,000 in advance') }; // rent is N450,000 per annum
    expect(ids(f)).toContain('T-ADVANCE-EXCESSIVE');
    expect(ids({ ...f, advancePayment: t('N450,000 in advance') })).not.toContain('T-ADVANCE-EXCESSIVE');
  });

  it('raises T-CONTRADICTION from a conflict the extraction noted', () => {
    const f = { ...cleanTenancyFields(), conflictNote: t('Two different rents', 'the yearly rent shall be N500,000') };
    expect(evaluate('tenancy', f)).toContainEqual({ id: 'T-CONTRADICTION', severity: 'high', quote: 'the yearly rent shall be N500,000', missing: false });
  });

  it('a non-refundable deposit fires once, not also as "unclear"', () => {
    const f = { ...cleanTenancyFields(), depositClause: t('The deposit may be used by the landlord for any purpose.') };
    expect(ids(f).filter((id) => id.startsWith('T-DEPOSIT'))).toEqual(['T-DEPOSIT-NONREFUNDABLE']);
  });

  it('a room count is not an address ("2-bedroom flat" is vague)', () => {
    expect(ids({ ...cleanTenancyFields(), property: t('2-bedroom flat') })).toContain('T-PROPERTY-VAGUE');
    expect(ids({ ...cleanTenancyFields(), property: t('2-bedroom flat, 14 Ikot Ekpene Rd') })).not.toContain('T-PROPERTY-VAGUE');
  });

  it('receipts: "no receipt" fires even without cash; cash with a receipt does not', () => {
    expect(ids({ ...cleanTenancyFields(), paymentClause: t('No receipt shall be issued for payments.') })).toContain('T-NO-RECEIPT');
    expect(ids({ ...cleanTenancyFields(), paymentClause: t('Rent may be paid in cash against a signed receipt.') })).not.toContain('T-NO-RECEIPT');
  });
});

describe('fallback judgement: clauses no rule covers', () => {
  const entry = t('The caretaker may inspect the flat every week.');

  it('raises T-UNFAIR-* with the clause as quote and the model reason kept for the explain step', () => {
    const f = { ...cleanTenancyFields(), entryClause: entry, unfairClauses: [{ field: 'entryClause' as const, reason: 'Weekly inspections leave the tenant no privacy.' }] };
    expect(evaluate('tenancy', f)).toEqual([
      { id: 'T-UNFAIR-ENTRY', severity: 'medium', quote: entry.value, missing: false, reason: 'Weekly inspections leave the tenant no privacy.' },
    ]);
  });

  it('stays silent when a rule already covers the clause, the clause is missing, or it is listed twice', () => {
    const covered = {
      ...cleanTenancyFields(),
      entryClause: t('The landlord may enter at any time.'),
      unfairClauses: [{ field: 'entryClause' as const, reason: 'x' }],
    };
    expect(ids(covered)).toEqual(['T-ENTRY-NO-NOTICE']);
    expect(ids({ ...cleanTenancyFields(), unfairClauses: [{ field: 'feesClause', reason: 'x' }] })).toEqual([]);
    const twice = { ...cleanTenancyFields(), entryClause: entry, unfairClauses: [{ field: 'entryClause' as const, reason: 'a' }, { field: 'entryClause' as const, reason: 'b' }] };
    expect(ids(twice)).toEqual(['T-UNFAIR-ENTRY']);
  });

  it('checks clauses that rules exist for too (deposit clause that is refundable but otherwise one-sided)', () => {
    const f = {
      ...cleanTenancyFields(),
      unfairClauses: [{ field: 'depositClause' as const, reason: 'The landlord alone decides the cost of damage.' }],
    };
    expect(ids(f)).toEqual(['T-UNFAIR-DEPOSIT']);
  });

  it('has one fallback id per clause field, each with copy', () => {
    expect(listFallbackFlagIds()).toHaveLength(13);
    for (const id of listFallbackFlagIds()) expect(flagCopy[id], id).toBeDefined();
  });

  it('sends the reason to the explain step, but never to the client', async () => {
    const fields = { ...cleanTenancyFields(), entryClause: entry, unfairClauses: [{ field: 'entryClause' as const, reason: 'No privacy.' }] };
    const { app, model } = buildTestApp({ model: { extract: [tenancyExtraction(fields)] } });
    const res = await request(app).post('/api/analyze').attach('file', await makeJpeg(), 'a.jpg').field('docType', 'tenancy').field('lang', 'en');
    const body = AnalyzeResponse.parse(res.body);
    expect(body.flags.map((f) => f.id)).toEqual(['T-UNFAIR-ENTRY']);
    expect(JSON.stringify(res.body)).not.toContain('No privacy.');
    const explainCall = model.calls.find((c) => JSON.stringify(c.parts).includes('<analysis>'));
    const payload = payloadOf<{ flags: Array<{ id: string; readerConcern: string | null }> }>(explainCall!, 'analysis');
    expect(payload.flags[0]).toMatchObject({ id: 'T-UNFAIR-ENTRY', readerConcern: 'No privacy.' });
  });
});

describe('bug fixes', () => {
  it('duration "two (2) years" that is really advance rent is moved to advancePayment', () => {
    const misread = { ...cleanTenancyFields(), duration: t('two (2) years rent in advance') };
    const fixed = separateAdvanceFromDuration(misread);
    expect(fixed.duration.value).toBeNull();
    expect(fixed.advancePayment.value).toBe('two (2) years rent in advance');

    const fromSentence = { ...cleanTenancyFields(), duration: t('two (2) years', "two (2) years' rent in advance") };
    expect(separateAdvanceFromDuration(fromSentence).duration.value).toBeNull();
  });

  it('keeps a real term, even when its sentence also mentions advance rent', () => {
    const f = { ...cleanTenancyFields(), duration: t('one (1) year', "a term of one (1) year, with two (2) years' rent in advance") };
    expect(separateAdvanceFromDuration(f)).toBe(f);
    expect(separateAdvanceFromDuration(cleanTenancyFields()).duration.value).toBe('one (1) year');
  });

  it('T-DURATION-MISSING is only about the length of the tenancy, and its title says so', () => {
    expect(ids({ ...cleanTenancyFields(), startDate: none() })).toEqual(['T-START-DATE-MISSING']);
    expect(ids({ ...cleanTenancyFields(), duration: none() })).toEqual(['T-DURATION-MISSING']);
    expect(flagCopy['T-DURATION-MISSING']?.title).toBe('Length of the tenancy is missing');
    expect(flagCopy['T-START-DATE-MISSING']?.title).toBe('Start date is missing');
  });

  it('English titles are the fixed rule titles, whatever title the model writes', async () => {
    const wrongTitle = (req: Parameters<typeof payloadOf>[0]) => {
      const p = payloadOf<{ flags: Array<{ id: string }>; checklist: Array<{ id: string; text: string }> }>(req, 'analysis');
      return { summary: 'A tenancy.', flags: p.flags.map((f) => ({ id: f.id, title: 'Start date is missing', explanation: 'Why?' })), checklist: p.checklist };
    };
    const { app } = buildTestApp({
      model: { extract: [tenancyExtraction({ ...cleanTenancyFields(), duration: none() })], explain: [wrongTitle] },
    });
    const res = await request(app).post('/api/analyze').attach('file', await makeJpeg(), 'a.jpg').field('docType', 'tenancy').field('lang', 'en');
    expect(AnalyzeResponse.parse(res.body).flags[0]).toMatchObject({ id: 'T-DURATION-MISSING', title: 'Length of the tenancy is missing' });
  });
});

describe('receipt and deed rules', () => {
  const saleIds = (f: ReturnType<typeof cleanSaleFields>) => evaluate('sale', f).map((x) => x.id);

  it('flags one sum that covers land and other charges', () => {
    const f = { ...cleanSaleFields(), price: t('N4,500,000 inclusive of survey and documentation') };
    expect(saleIds(f)).toContain('S-PAYMENT-NOT-ITEMISED');
  });

  it('flags a title with no survey plan, but not twice when there is no title at all', () => {
    const noTitle = { ...cleanSaleFields(), titleReference: none(), surveyPlanReference: none() };
    expect(saleIds(noTitle)).toEqual(['S-TITLE-NOT-REFERENCED']);
  });

  it('still flags a missing seller signature and a missing witness', () => {
    const f = { ...cleanSaleFields(), signatures: { ...cleanSaleFields().signatures, seller: { present: false, confidence: 0.9 } }, witnessName: none() };
    expect(saleIds(f)).toEqual(['S-SIG-SELLER', 'S-WITNESS-MISSING']);
  });
});

describe('/api/compare with the new rules', () => {
  const compareTwo = async (app: Parameters<typeof request>[0], docTypes: string[], lang = 'en') => {
    const jpeg = await makeJpeg();
    let req = request(app).post('/api/compare');
    for (const [i, type] of docTypes.entries()) req = req.attach('files', jpeg, `${i}.jpg`).field('docTypes', type);
    return req.field('lang', lang);
  };

  it('two tenancies: new flags are prefixed per document, and there is no land registry line', async () => {
    const { app } = buildTestApp({ model: { extract: [extractByType({ tenancy: tenancyExtraction(badAgreement()) })] } });
    const res = await compareTwo(app, ['tenancy', 'tenancy']);
    expect(res.status).toBe(200);
    const body = CompareResponse.parse(res.body);
    expect(body.documents[0]?.flags.map((f) => f.id)).toContain('d0:T-ADVANCE-EXCESSIVE');
    expect(body.documents[1]?.flags.map((f) => f.id)).toContain('d1:T-RIGHTS-WAIVED');
    expect(body.checklist.some((c) => /land registry/i.test(c.text))).toBe(false);
  });

  it('a sale with a survey plan still ends with the land registry line and fires the new sale rules', async () => {
    const sale = saleExtraction({ ...cleanSaleFields(), otherCharges: t('survey and documentation fees') });
    const { app } = buildTestApp({ model: { extract: [extractByType({ sale, survey_plan: surveyPlanExtraction(cleanSurveyPlanFields()) })] } });
    const res = await compareTwo(app, ['sale', 'survey_plan']);
    expect(res.status).toBe(200);
    const body = CompareResponse.parse(res.body);
    expect(body.documents[0]?.flags.map((f) => f.id)).toEqual(['d0:S-PAYMENT-NOT-ITEMISED']);
    expect(body.checklist.at(-1)?.text).toBe(REGISTRY_LINE);
    expect(body.comparisons.find((c) => c.id === 'cmp-plot-size')?.status).toBe('match');
  });

  it('the language toggle works on a compare result', async () => {
    const sale = saleExtraction(cleanSaleFields());
    const { app } = buildTestApp({ model: { extract: [extractByType({ sale, survey_plan: surveyPlanExtraction(cleanSurveyPlanFields()) })] } });
    const first = CompareResponse.parse((await compareTwo(app, ['sale', 'survey_plan'])).body);
    const res = await request(app).post('/api/explain').send({ requestId: first.requestId, lang: 'pcm' });
    expect(res.status).toBe(200);
    expect(res.body.lang).toBe('pcm');
    expect(res.body.checklist.every((c: { text: string }) => c.text.endsWith('(pcm)'))).toBe(true);
  });
});
