import { describe, expect, it } from 'vitest';
import { BANNED } from '../src/pipeline/explain.js';
import { buildChecklist, REGISTRY_LINE, translateChecklist } from '../src/rules/checklists.js';
import { rulesConfig } from '../src/rules/config.js';
import { containsPhrase, evaluate, listFallbackFlagIds, listRules } from '../src/rules/engine.js';
import { flagCopy, flagCopyPcm } from '../src/rules/flagCopy.js';
import { parseAmount } from '../src/rules/sale.js';
import type { AuthorityLetterFields } from '../src/schemas/authorityLetter.js';
import type { SaleFields } from '../src/schemas/sale.js';
import type { SurveyPlanFields } from '../src/schemas/surveyPlan.js';
import type { TenancyFields } from '../src/schemas/tenancy.js';
import {
  cleanAuthorityLetterFields,
  cleanSaleFields,
  cleanSurveyPlanFields,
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
const surveyIds = (f: SurveyPlanFields) => ids(evaluate('survey_plan', f));
const letterIds = (f: AuthorityLetterFields) => ids(evaluate('authority_letter', f));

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
      'T-START-DATE-MISSING',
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
  { id: 'T-DURATION-MISSING', fire: (f) => ({ ...f, duration: none() }), noFire: (f) => ({ ...f, startDate: none() }) },
  { id: 'T-START-DATE-MISSING', fire: (f) => ({ ...f, startDate: none() }), noFire: (f) => ({ ...f, duration: none() }) },
  {
    id: 'T-ADVANCE-EXCESSIVE',
    fire: (f) => ({ ...f, advancePayment: t('two (2) years rent in advance') }),
    noFire: (f) => ({ ...f, advancePayment: t('one (1) year rent in advance') }),
  },
  {
    id: 'T-CONTRADICTION',
    fire: (f) => ({ ...f, duration: t('one (1) year'), advancePayment: t('two (2) years rent payable in advance') }),
    noFire: (f) => ({ ...f, duration: t('two (2) years'), advancePayment: t('two (2) years rent payable in advance') }),
  },
  {
    id: 'T-AUTO-RENEW',
    fire: (f) => ({ ...f, renewalClause: t('This tenancy shall automatically renew at the prevailing rent fixed by the landlord.') }),
    noFire: (f) => ({ ...f, renewalClause: t('This tenancy shall be renewed automatically at a rent agreed by both parties.') }),
  },
  {
    id: 'T-NOTICE-UNEQUAL',
    fire: (f) => ({ ...f, landlordNoticePeriod: t("one (1) month's notice"), tenantNoticePeriod: t("six (6) months' notice") }),
    noFire: (f) => ({ ...f, landlordNoticePeriod: t("three (3) months' notice"), tenantNoticePeriod: t("three (3) months' notice") }),
  },
  {
    id: 'T-DEPOSIT-NONREFUNDABLE',
    fire: (f) => ({ ...f, depositClause: t('The caution deposit of N50,000 is non-refundable.') }),
    noFire: (f) => f,
  },
  {
    id: 'T-FEES-EXCESSIVE',
    fire: (f) => ({ ...f, feesClause: t('Agency fee: 20% of the annual rent. Legal fee: 10%.') }),
    noFire: (f) => ({ ...f, feesClause: t('Agency fee 10% and legal fee 10% of the annual rent.') }),
  },
  {
    id: 'T-NO-RECEIPT',
    fire: (f) => ({ ...f, paymentClause: t('All payments shall be made in cash to the caretaker.') }),
    noFire: (f) => ({ ...f, paymentClause: t('Rent shall be paid by bank transfer and a receipt issued for each payment.') }),
  },
  {
    id: 'T-REPAIRS-STRUCTURAL',
    fire: (f) => ({ ...f, repairsClause: t('The Tenant shall be responsible for all repairs, including structural repairs to the building.') }),
    noFire: (f) => f, // "The Landlord shall bear the cost of structural repairs; the Tenant shall bear minor repairs."
  },
  {
    id: 'T-ENTRY-NO-NOTICE',
    fire: (f) => ({ ...f, entryClause: t('The landlord or his agent may enter the premises at any time.') }),
    noFire: (f) => ({ ...f, entryClause: t('The landlord may enter at any time after giving 24 hours notice.') }),
  },
  {
    id: 'T-TERMINATION-FORFEIT',
    fire: (f) => ({ ...f, terminationClause: t('The landlord may terminate this tenancy at any time and the rent paid shall be forfeited.') }),
    noFire: (f) => ({ ...f, terminationClause: t('If the landlord ends the tenancy early, rent for the unused period shall be refunded.') }),
  },
  {
    id: 'T-RIGHTS-WAIVED',
    fire: (f) => ({ ...f, disputeClause: t('The tenant shall not take any legal action or go to court against the landlord.') }),
    noFire: (f) => ({ ...f, disputeClause: t('Any dispute shall first go to mediation before either party goes to court.') }),
  },
  {
    id: 'T-RESTRICTIONS-UNUSUAL',
    fire: (f) => ({ ...f, restrictionsClause: t('No visitors are allowed after 9pm and the tenant shall not cook in the room.') }),
    noFire: (f) => ({ ...f, restrictionsClause: t('The premises shall not be used for business purposes.') }),
  },
  {
    id: 'T-PRIOR-BILLS',
    fire: (f) => ({ ...f, utilitiesClause: t('The tenant shall settle any outstanding electricity bills of the previous tenant.') }),
    noFire: (f) => ({ ...f, utilitiesClause: t('The tenant shall pay for electricity and water used during the tenancy.') }),
  },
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
    id: 'S-SURVEY-PLAN-MISSING',
    fire: (f) => ({ ...f, titleReference: t('Certificate of Occupancy No. CR/123/2020'), surveyPlanReference: none() }),
    noFire: (f) => ({ ...f, titleReference: t('Certificate of Occupancy No. CR/123/2020'), surveyPlanReference: t('CR/4471/2025') }),
  },
  {
    id: 'S-PAYMENT-NOT-ITEMISED',
    fire: (f) => ({ ...f, otherCharges: t('survey and documentation fees') }),
    noFire: (f) => ({ ...f, otherCharges: t('survey fee N150,000; documentation fee N50,000') }),
  },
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

const unsigned = { present: false, confidence: 0.9 };

const surveyCases: Array<Case<SurveyPlanFields>> = [
  { id: 'V-OWNER-MISSING', fire: (f) => ({ ...f, ownerName: none() }), noFire: (f) => f },
  { id: 'V-PLAN-NUMBER-MISSING', fire: (f) => ({ ...f, planNumber: none() }), noFire: (f) => f },
  { id: 'V-SIZE-MISSING', fire: (f) => ({ ...f, plotSize: t('648', '648', 0.2) }), noFire: (f) => f },
  {
    id: 'V-BEACONS-MISSING',
    fire: (f) => ({ ...f, beaconNumbers: none(), coordinates: none() }),
    noFire: (f) => ({ ...f, beaconNumbers: none(), coordinates: t('N 543210.12 E 345678.90') }),
  },
  { id: 'V-SIG-SURVEYOR', fire: (f) => ({ ...f, signatures: { surveyor: unsigned } }), noFire: (f) => f },
  { id: 'V-NOT-LODGED', fire: (f) => ({ ...f, lodgementStamp: none() }), noFire: (f) => f },
];

const letterCases: Array<Case<AuthorityLetterFields>> = [
  { id: 'A-GRANTOR-MISSING', fire: (f) => ({ ...f, grantor: none() }), noFire: (f) => f },
  { id: 'A-ATTORNEY-MISSING', fire: (f) => ({ ...f, attorney: none() }), noFire: (f) => f },
  { id: 'A-PROPERTY-MISSING', fire: (f) => ({ ...f, property: none() }), noFire: (f) => f },
  {
    id: 'A-SALE-NOT-STATED',
    fire: (f) => ({ ...f, powers: t('to act for the family in all matters') }),
    noFire: (f) => ({ ...f, powers: t('to alienate and transfer the land') }),
  },
  { id: 'A-SIG-GRANTOR', fire: (f) => ({ ...f, signatures: { ...f.signatures, grantor: unsigned } }), noFire: (f) => f },
  { id: 'A-WITNESS-MISSING', fire: (f) => ({ ...f, witnessName: none() }), noFire: (f) => f },
  { id: 'A-DATE-MISSING', fire: (f) => ({ ...f, documentDate: none() }), noFire: (f) => f },
];

describe('every rule fires and stays silent', () => {
  it('covers every rule in the PRD tables and the compare-only types', () => {
    const covered = [...tenancyCases, ...saleCases, ...surveyCases, ...letterCases].map((c) => c.id).sort();
    expect(covered).toEqual(listRules().map((r) => r.id).sort());
    expect(listRules()).toHaveLength(53);
  });

  it('clean survey plans and authority letters fire nothing', () => {
    expect(surveyIds(cleanSurveyPlanFields())).toEqual([]);
    expect(letterIds(cleanAuthorityLetterFields())).toEqual([]);
  });

  it('quotes the powers clause when an authority letter does not mention selling', () => {
    const flags = evaluate('authority_letter', { ...cleanAuthorityLetterFields(), powers: t('to act for the family in all matters') });
    expect(flags).toEqual([{ id: 'A-SALE-NOT-STATED', severity: 'high', quote: 'to act for the family in all matters', missing: false }]);
  });

  for (const c of surveyCases) {
    it(c.id, () => {
      expect(surveyIds(c.fire(cleanSurveyPlanFields()))).toContain(c.id);
      expect(surveyIds(c.noFire(cleanSurveyPlanFields()))).not.toContain(c.id);
    });
  }
  for (const c of letterCases) {
    it(c.id, () => {
      expect(letterIds(c.fire(cleanAuthorityLetterFields()))).toContain(c.id);
      expect(letterIds(c.noFire(cleanAuthorityLetterFields()))).not.toContain(c.id);
    });
  }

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
  it('has fallback copy for every rule and fallback flag, without banned wording, in English and (tenancy, sale) Pidgin', () => {
    const all = [...listRules(), ...listFallbackFlagIds().map((id) => ({ id, docType: 'tenancy' as const }))];
    for (const { id, docType } of all) {
      const copies = docType === 'tenancy' || docType === 'sale' ? [flagCopy[id], flagCopyPcm[id]] : [flagCopy[id]];
      for (const copy of copies) {
        expect(copy, id).toBeDefined();
        expect(copy?.question.endsWith('?'), id).toBe(true);
        expect(copy?.title.split(/\s+/).length, id).toBeLessThan(10);
        expect(JSON.stringify(copy)).not.toMatch(BANNED);
      }
    }
  });

  it('numbers items C-1.. and ends with the land registry line only for land documents', () => {
    for (const docType of ['tenancy', 'sale'] as const) {
      const list = buildChecklist(docType, []);
      expect(list.map((c) => c.id)).toEqual(list.map((_, i) => `C-${i + 1}`));
    }
    expect(buildChecklist('sale', []).at(-1)?.text).toBe(REGISTRY_LINE);
    expect(REGISTRY_LINE.endsWith('confirm with your state land registry.')).toBe(true);
    expect(buildChecklist('tenancy', []).some((c) => /land registry/i.test(c.text))).toBe(false);
  });

  it('has static Pidgin copy for every checklist item', () => {
    const tenancyIds = listRules().filter((r) => r.docType === 'tenancy').map((r) => r.id);
    const saleIds = listRules().filter((r) => r.docType === 'sale').map((r) => r.id);
    for (const list of [buildChecklist('tenancy', tenancyIds), buildChecklist('sale', saleIds)]) {
      for (const item of list) expect(translateChecklist(item.text, 'pcm'), item.text).not.toBe(item.text);
    }
  });

  it('puts flag-specific items first', () => {
    const list = buildChecklist('tenancy', ['T-NOTICE-MISSING']);
    expect(list[0]).toEqual({ id: 'C-1', text: 'Ask for a written notice clause before you sign.' });
  });
});
