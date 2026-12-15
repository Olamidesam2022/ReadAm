import { describe, expect, it } from 'vitest';
import { buildChecklist, REGISTRY_LINE } from '../src/rules/checklists.js';
import { rulesConfig } from '../src/rules/config.js';
import { containsPhrase, evaluate, listRules } from '../src/rules/engine.js';
import { flagCopy } from '../src/rules/flagCopy.js';
import { parseAmount } from '../src/rules/sale.js';
import type { SaleFields } from '../src/schemas/sale.js';
import type { TenancyFields } from '../src/schemas/tenancy.js';
import {
  cleanSaleFields,
  cleanTenancyFields,
  none,
  partialTenancyFields,
  sampleATenancyFields,
  sampleBTenancyFields,
  sampleCSaleFields,
  sampleDSaleFields,
  t,
} from './samples.js';

const ids = (flags: Array<{ id: string }>) => flags.map((f) => f.id);
const tenancyIds = (f: TenancyFields) => ids(evaluate('tenancy', f));
const saleIds = (f: SaleFields) => ids(evaluate('sale', f));

describe('PRD demo samples (main tab section 12)', () => {
  it('A: no notice period, rent reviewed from time to time', () => {
    expect(tenancyIds(sampleATenancyFields())).toEqual(['T-RENT-DISCRETION', 'T-NOTICE-MISSING']);
  });
  it('B: no witness, undated', () => {
    expect(tenancyIds(sampleBTenancyFields())).toEqual(['T-WITNESS-MISSING', 'T-DATE-MISSING']);
  });
  it('C: family representative, vague boundaries, no title', () => {
    expect(saleIds(sampleCSaleFields())).toEqual(['S-SELLER-CAPACITY', 'S-PROPERTY-VAGUE', 'S-TITLE-NOT-REFERENCED']);
  });
  it("D: deed without governor's consent, one witness missing", () => {
    expect(saleIds(sampleDSaleFields())).toEqual(['S-CONSENT-NOT-MENTIONED', 'S-WITNESS-MISSING']);
  });
  it('E: a clean agreement fires nothing (no over-flagging)', () => {
    expect(tenancyIds(cleanTenancyFields())).toEqual([]);
    expect(saleIds(cleanSaleFields())).toEqual([]);
  });
  it('partial: missing and low-confidence fields fire', () => {
    expect(tenancyIds(partialTenancyFields())).toEqual([
      'T-DURATION-MISSING',
      'T-NOTICE-MISSING',
      'T-REPAIRS-UNCLEAR',
      'T-DATE-MISSING',
    ]);
  });
});

// One case that fires each rule (from a clean base) and one that does not.
type Case<F> = { id: string; fire: (f: F) => F; noFire: (f: F) => F };

const tenancyCases: Array<Case<TenancyFields>> = [
  { id: 'T-PARTIES-MISSING', fire: (f) => ({ ...f, tenant: none() }), noFire: (f) => f },
  {
    id: 'T-PROPERTY-VAGUE',
    fire: (f) => ({ ...f, property: t('the house near the market') }),
    noFire: (f) => ({ ...f, property: t('Block B, Ekorinim Estate') }),
  },
  { id: 'T-DURATION-MISSING', fire: (f) => ({ ...f, startDate: none() }), noFire: (f) => f },
  {
    id: 'T-RENT-MISSING',
    fire: (f) => ({ ...f, rentFrequency: none(), rentAmount: t('N450,000') }),
    // frequency written inside the amount counts
    noFire: (f) => ({ ...f, rentFrequency: none(), rentAmount: t('N450,000 per annum') }),
  },
  {
    id: 'T-RENT-DISCRETION',
    fire: (f) => ({ ...f, rentReviewClause: t('The rent may be increased at the discretion of the landlord.') }),
    noFire: (f) => ({ ...f, rentReviewClause: t('The rent may be increased by mutual agreement.') }),
  },
  { id: 'T-NOTICE-MISSING', fire: (f) => ({ ...f, noticePeriod: none() }), noFire: (f) => f },
  {
    id: 'T-NOTICE-SHORT',
    fire: (f) => ({ ...f, noticePeriod: t("two weeks' notice") }),
    noFire: (f) => ({ ...f, noticePeriod: t('one calendar month notice') }),
  },
  {
    id: 'T-DEPOSIT-UNCLEAR',
    fire: (f) => ({ ...f, depositClause: t('The tenant shall pay a caution fee of N50,000.') }),
    noFire: (f) => ({ ...f, depositClause: none() }),
  },
  { id: 'T-REPAIRS-UNCLEAR', fire: (f) => ({ ...f, repairsClause: none() }), noFire: (f) => f },
  {
    id: 'T-SIG-LANDLORD',
    fire: (f) => ({ ...f, signatures: { ...f.signatures, landlord: { present: false, confidence: 0.9 } } }),
    noFire: (f) => f,
  },
  {
    id: 'T-SIG-TENANT',
    fire: (f) => ({ ...f, signatures: { ...f.signatures, tenant: { present: true, confidence: 0.2 } } }),
    noFire: (f) => f,
  },
  { id: 'T-WITNESS-MISSING', fire: (f) => ({ ...f, blankWitnessLine: true }), noFire: (f) => f },
  { id: 'T-DATE-MISSING', fire: (f) => ({ ...f, documentDate: none() }), noFire: (f) => f },
];

const saleCases: Array<Case<SaleFields>> = [
  { id: 'S-SELLER-MISSING', fire: (f) => ({ ...f, seller: none() }), noFire: (f) => f },
  {
    id: 'S-SELLER-CAPACITY',
    fire: (f) => ({ ...f, sellerCapacity: t('for and on behalf of the Ita family') }),
    noFire: (f) => ({
      ...f,
      sellerCapacity: t('for and on behalf of the Ita family'),
      authorityReference: t('Family resolution dated 2nd January 2027'),
    }),
  },
  { id: 'S-BUYER-MISSING', fire: (f) => ({ ...f, buyer: none() }), noFire: (f) => f },
  {
    id: 'S-PROPERTY-VAGUE',
    fire: (f) => ({ ...f, plotSize: none() }),
    noFire: (f) => ({ ...f, boundaryDescription: t('100 feet from the main road, bounded by Mr Eyo') }),
  },
  {
    id: 'S-PRICE-MISSING',
    fire: (f) => ({ ...f, amountPaid: t('N5,000,000') }), // paid more than the N4,500,000 total
    noFire: (f) => ({ ...f, amountPaid: t('N4.5m') }),
  },
  {
    id: 'S-PAYMENT-PARTIAL',
    fire: (f) => ({ ...f, amountPaid: t('N2,000,000') }),
    noFire: (f) => ({ ...f, amountPaid: t('N2,000,000'), paymentTerms: t('Balance of N2,500,000 by 30th June 2027') }),
  },
  { id: 'S-TITLE-NOT-REFERENCED', fire: (f) => ({ ...f, titleReference: none() }), noFire: (f) => f },
  {
    id: 'S-CONSENT-NOT-MENTIONED',
    fire: (f) => ({ ...f, governorConsentMentioned: false }),
    noFire: (f) => ({ ...f, governorConsentMentioned: false, docKind: { value: 'receipt', confidence: 0.9 } }),
  },
  {
    id: 'S-SIG-SELLER',
    fire: (f) => ({ ...f, signatures: { ...f.signatures, seller: { present: false, confidence: 0.9 } } }),
    noFire: (f) => f,
  },
  { id: 'S-WITNESS-MISSING', fire: (f) => ({ ...f, witnessName: none() }), noFire: (f) => f },
  { id: 'S-DATE-MISSING', fire: (f) => ({ ...f, documentDate: none() }), noFire: (f) => f },
];

describe('every rule fires and stays silent', () => {
  it('covers every rule in the PRD tables', () => {
    const covered = [...tenancyCases, ...saleCases].map((c) => c.id).sort();
    expect(covered).toEqual(listRules().map((r) => r.id).sort());
    expect(listRules()).toHaveLength(24);
  });

  for (const c of tenancyCases) {
    it(c.id, () => {
      expect(tenancyIds(c.fire(cleanTenancyFields()))).toContain(c.id);
      expect(tenancyIds(c.noFire(cleanTenancyFields()))).not.toContain(c.id);
    });
  }
  for (const c of saleCases) {
    it(c.id, () => {
      expect(saleIds(c.fire(cleanSaleFields()))).toContain(c.id);
      expect(saleIds(c.noFire(cleanSaleFields()))).not.toContain(c.id);
    });
  }
});

describe('rule behaviour', () => {
  it('treats a field below minConfidence as missing', () => {
    const f = { ...cleanTenancyFields(), noticePeriod: t("three months' notice", "three months' notice", 0.39) };
    expect(tenancyIds(f)).toContain('T-NOTICE-MISSING');
  });

  it('uses the severities from PRD section 9', () => {
    const severity = Object.fromEntries(listRules().map((r) => [r.id, r.severity]));
    expect(severity).toMatchObject({
      'T-PARTIES-MISSING': 'high',
      'T-PROPERTY-VAGUE': 'medium',
      'T-REPAIRS-UNCLEAR': 'low',
      'T-SIG-TENANT': 'medium',
      'S-PROPERTY-VAGUE': 'high',
      'S-PAYMENT-PARTIAL': 'medium',
      'S-CONSENT-NOT-MENTIONED': 'medium',
    });
  });

  it('quotes verbatim source text for clause flags and marks missing ones', () => {
    const flags = evaluate('tenancy', sampleATenancyFields());
    expect(flags).toEqual([
      { id: 'T-RENT-DISCRETION', severity: 'high', quote: 'rent may be reviewed by the Landlord from time to time', missing: false },
      { id: 'T-NOTICE-MISSING', severity: 'high', quote: null, missing: true },
    ]);
  });

  it('every quote is a substring of the extracted text', () => {
    const cases: Array<[ReturnType<typeof evaluate>, object]> = [
      [evaluate('tenancy', sampleATenancyFields()), sampleATenancyFields()],
      [evaluate('sale', sampleCSaleFields()), sampleCSaleFields()],
    ];
    for (const [flags, fields] of cases) {
      const corpus = JSON.stringify(fields);
      for (const flag of flags) {
        if (flag.quote !== null) expect(corpus).toContain(flag.quote);
        expect(flag.quote === null || flag.missing === false).toBe(true);
      }
    }
  });

  it('is deterministic', () => {
    const a = evaluate('sale', sampleCSaleFields());
    const b = evaluate('sale', sampleCSaleFields());
    expect(a).toEqual(b);
  });

  it('matches phrases on word boundaries', () => {
    expect(containsPhrase('signed by the estate agent', rulesConfig.sellerCapacityPhrases)).toBe(true);
    expect(containsPhrase('property management fee', rulesConfig.sellerCapacityPhrases)).toBe(false);
  });

  it('respects config thresholds instead of hard-coded values', () => {
    const f = { ...cleanTenancyFields(), noticePeriod: t('one month notice') };
    expect(ids(evaluate('tenancy', f))).not.toContain('T-NOTICE-SHORT');
    expect(ids(evaluate('tenancy', f, { ...rulesConfig, minNoticeDaysYearly: 60 }))).toContain('T-NOTICE-SHORT');
  });

  it('flags one-sided rent increase wording beyond the PRD examples', () => {
    const base = cleanTenancyFields();
    expect(tenancyIds({ ...base, rentReviewClause: t('The landlord may increase the rent at any time.') })).toContain('T-RENT-DISCRETION');
    expect(tenancyIds({ ...base, rentReviewClause: t('The landlord may increase the rent at any time with the consent of the tenant.') })).not.toContain('T-RENT-DISCRETION');
  });

  it('does not apply T-NOTICE-SHORT to monthly tenancies', () => {
    const f = {
      ...cleanTenancyFields(),
      rentFrequency: t('monthly'),
      duration: t('6 months'),
      noticePeriod: t('two weeks'),
    };
    expect(tenancyIds(f)).not.toContain('T-NOTICE-SHORT');
  });
});

describe('parseAmount', () => {
  it.each([
    ['NGN 1,500,000', 1_500_000],
    ['N1.5m', 1_500_000],
    ['₦ 2,000,000.00', 2_000_000],
    ['500k', 500_000],
    ['the sum of N3,000,000 (Three Million Naira) only', 3_000_000],
  ])('%s', (text, value) => {
    expect(parseAmount(text)?.value).toBe(value);
  });
  it('returns null when there is no single clear figure', () => {
    expect(parseAmount('N500,000 paid on 12/03/2026')).toBeNull();
    expect(parseAmount('three million naira')).toBeNull();
  });
});

describe('flag copy and checklists', () => {
  it('has fallback copy for every rule, without "illegal" or "invalid"', () => {
    for (const { id } of listRules()) {
      const copy = flagCopy[id];
      expect(copy, id).toBeDefined();
      expect(copy?.question.endsWith('?'), id).toBe(true);
      expect(JSON.stringify(copy)).not.toMatch(/\b(illegal|invalid|unlawful)\b/i);
    }
  });

  it('numbers items C-1.. and ends with the state land registry line', () => {
    for (const docType of ['tenancy', 'sale'] as const) {
      const list = buildChecklist(docType, []);
      expect(list.map((c) => c.id)).toEqual(list.map((_, i) => `C-${i + 1}`));
      expect(list.at(-1)?.text).toBe(REGISTRY_LINE);
      expect(REGISTRY_LINE.endsWith('confirm with your state land registry.')).toBe(true);
    }
  });

  it('puts flag-specific items first', () => {
    const list = buildChecklist('tenancy', ['T-NOTICE-MISSING']);
    expect(list[0]).toEqual({ id: 'C-1', text: 'Ask for a written notice clause before you sign.' });
  });
});
