import { describe, expect, it } from 'vitest';
import { checkIsoDate, toKeyDates } from '../src/pipeline/keyDates.js';
import { buildCompareChecklist, REGISTRY_LINE } from '../src/rules/checklists.js';
import {
  compareAmounts,
  compareAreas,
  compareDocuments,
  compareLocations,
  compareNames,
  comparisonCopy,
  parseArea,
  type CompareInputDoc,
} from '../src/rules/compare.js';
import { baseFlagId, docFlagId } from '../src/rules/flagIds.js';
import { cleanAuthorityLetterFields, cleanSaleFields, cleanSurveyPlanFields, cleanTenancyFields, none, t } from './samples.js';

describe('name matching', () => {
  it.each([
    ['Mr E. Okon', 'Emmanuel Okon'],
    ['Mr Edet Okon Ita', 'Edet Okon Ita'],
    ['Okon family', 'Chief Bassey Okon (family head)'],
    ['MRS GRACE UDO', 'Grace Udo'],
    ['Okon Estate Ltd', 'Okon Estate Limited'],
  ])('%s matches %s', (a, b) => expect(compareNames(a, b)).toBe('match'));

  it.each([
    ['Mr E. Okon', 'Okon Estate Ltd'], // a person never matches a company
    ['Grace Udo', 'Grace Effiong'],
    ['Edet Okon', 'Bassey Etim'],
  ])('%s does not match %s', (a, b) => expect(compareNames(a, b)).toBe('mismatch'));

  it('cannot compare a name made only of titles', () => {
    expect(compareNames('Mr', 'Grace Udo')).toBeNull();
  });
});

describe('location matching', () => {
  it('matches the same place written differently', () => {
    expect(compareLocations('Plot 12, Satellite Town, Calabar', 'AT SATELLITE TOWN, CALABAR MUNICIPALITY')).toBe('match');
    expect(compareLocations('Ikot Ekpene Road, Calabar', 'Plot along Ikot Ekpene Rd, Calabar (450 sqm)')).toBe('match');
  });
  it('flags different places and different street numbers', () => {
    expect(compareLocations('22 Marian Road, Calabar', '5 Ikot Ekpene Road, Uyo')).toBe('mismatch');
    expect(compareLocations('14 Ikot Ekpene Road, Calabar', '22 Ikot Ekpene Road, Calabar')).toBe('mismatch');
  });
});

describe('plot size matching', () => {
  it('reads common ways of writing a size', () => {
    expect(parseArea('AREA = 648.00 SQ. METRES')).toEqual({ sqm: 648 });
    expect(parseArea('648 square metres')).toEqual({ sqm: 648 });
    expect(parseArea('0.0648 hectares')).toMatchObject({ sqm: expect.closeTo(648, 3) });
    expect(parseArea('60ft by 120ft')).toMatchObject({ sqm: expect.closeTo(668.9, 1) });
    expect(parseArea('one plot')).toEqual({ plots: 1 });
    expect(parseArea('half plot')).toEqual({ plots: 0.5 });
    expect(parseArea('a big piece of land')).toBeNull();
  });
  it('matches within 5% and flags bigger differences', () => {
    expect(compareAreas('648 sqm', 'AREA = 650.00 SQ. METRES')).toBe('match');
    expect(compareAreas('600 square metres', '450.00 sq. metres')).toBe('mismatch');
    expect(compareAreas('one plot', 'two plots')).toBe('mismatch');
  });
  it('does not compare plots with square metres: a plot differs by state', () => {
    expect(compareAreas('one plot', '648 sqm')).toBeNull();
  });
});

describe('amount matching', () => {
  it('matches the same price written differently, and flags a different one', () => {
    expect(compareAmounts('NGN 4,500,000', 'N4.5m')).toBe('match');
    expect(compareAmounts('N4,500,000', 'N5,400,000')).toBe('mismatch');
    expect(compareAmounts('N4,500,000', '$4,500,000')).toBe('mismatch');
    expect(compareAmounts('four million naira', 'N4,000,000')).toBeNull();
  });
});

const doc = <D extends CompareInputDoc['docType']>(index: number, docType: D, fields: Extract<CompareInputDoc, { docType: D }>['fields']) =>
  ({ index, docType, fields }) as CompareInputDoc;

describe('compareDocuments', () => {
  it('finds every detail matching for a consistent sale, survey plan and authority letter', () => {
    const results = compareDocuments([
      doc(0, 'sale', cleanSaleFields()),
      doc(1, 'survey_plan', cleanSurveyPlanFields()),
      doc(2, 'authority_letter', cleanAuthorityLetterFields()),
    ]);
    expect(results.map((r) => [r.id, r.status])).toEqual([
      ['cmp-seller', 'match'],
      ['cmp-authority', 'match'],
      ['cmp-owner', 'match'],
      ['cmp-location', 'match'],
      ['cmp-plot-size', 'match'],
    ]);
    expect(results.every((r) => r.severity === 'low')).toBe(true);
    // Values list every document, null where the type does not hold the detail.
    expect(results.find((r) => r.id === 'cmp-plot-size')?.values).toEqual([
      { docIndex: 0, value: '648 square metres', quote: '648 square metres' },
      { docIndex: 1, value: '648.00 sq. metres', quote: 'AREA = 648.00 SQ. METRES' },
      { docIndex: 2, value: null, quote: null },
    ]);
  });

  it('reports mismatches with the detail severity', () => {
    const survey = { ...cleanSurveyPlanFields(), ownerName: t('Okon Estate Ltd'), plotSize: t('450.00 sq. metres') };
    const results = compareDocuments([doc(0, 'sale', cleanSaleFields()), doc(1, 'survey_plan', survey)]);
    const byId = Object.fromEntries(results.map((r) => [r.id, r]));
    expect(byId['cmp-seller']).toMatchObject({ status: 'mismatch', severity: 'high' });
    expect(byId['cmp-plot-size']).toMatchObject({ status: 'mismatch', severity: 'high' });
    expect(byId['cmp-location']).toMatchObject({ status: 'match', severity: 'low' });
  });

  it('uses unverifiable, never match, when a detail is missing from a document or a document is unreadable', () => {
    const missingSize = compareDocuments([
      doc(0, 'sale', { ...cleanSaleFields(), plotSize: none() }),
      doc(1, 'survey_plan', cleanSurveyPlanFields()),
    ]);
    expect(missingSize.find((r) => r.id === 'cmp-plot-size')?.status).toBe('unverifiable');

    const unreadable = compareDocuments([doc(0, 'sale', cleanSaleFields()), doc(1, 'survey_plan', null)]);
    expect(unreadable.map((r) => r.status)).toEqual(['unverifiable', 'unverifiable', 'unverifiable']);
  });

  it('compares the same type twice, and skips details only one document holds', () => {
    const results = compareDocuments([
      doc(0, 'tenancy', cleanTenancyFields()),
      doc(1, 'tenancy', { ...cleanTenancyFields(), rentAmount: t('N500,000') }),
    ]);
    expect(results.map((r) => [r.id, r.status])).toEqual([
      ['cmp-seller', 'match'],
      ['cmp-buyer', 'match'],
      ['cmp-location', 'match'],
      ['cmp-rent', 'mismatch'],
    ]);
  });

  it('never words a mismatch as wrongdoing, and names the landlord for tenancies', () => {
    expect(comparisonCopy('cmp-rent', 'mismatch', 'the landlord').explanation).toMatch(/^These details do not match\. Ask the landlord/);
    expect(comparisonCopy('cmp-plot-size', 'unverifiable', 'the seller').explanation).toMatch(/could not/);
  });
});

describe('compare checklist and flag ids', () => {
  it('puts mismatch items first, then flag items, and ends with the registry line', () => {
    const list = buildCompareChecklist(['cmp-plot-size'], [docFlagId(1, 'V-PLAN-NUMBER-MISSING')]);
    expect(list[0]?.text).toMatch(/surveyor to measure/);
    expect(list[1]?.text).toMatch(/survey plan number/);
    expect(list.at(-1)?.text).toBe(REGISTRY_LINE);
    expect(list.map((c) => c.id)).toEqual(list.map((_, i) => `C-${i + 1}`));
  });
  it('prefixes and strips document positions', () => {
    expect(docFlagId(0, 'S-SIG-SELLER')).toBe('d0:S-SIG-SELLER');
    expect(baseFlagId('d3:S-SIG-SELLER')).toBe('S-SIG-SELLER');
    expect(baseFlagId('S-SIG-SELLER')).toBe('S-SIG-SELLER');
  });
});

describe('key dates', () => {
  it('accepts only real calendar dates', () => {
    expect(checkIsoDate('2027-12-31')).toBe('2027-12-31');
    expect(checkIsoDate('2027-02-30')).toBeNull();
    expect(checkIsoDate('31/12/2027')).toBeNull();
    expect(checkIsoDate(null)).toBeNull();
  });

  it('assigns ids, drops empty entries and keeps undefined as undefined', () => {
    expect(toKeyDates(undefined)).toBeUndefined();
    expect(toKeyDates([])).toEqual([]);
    expect(
      toKeyDates([
        { type: 'tenancy_end', label: 'Tenancy ends', date: '2027-12-31', rawText: 'for a term of 1 year', confidence: 0.876 },
        { type: 'other', label: '', date: null, rawText: '  ', confidence: 0.5 },
        { type: 'rent_due', label: '', date: '2027-02-30', rawText: 'rent due on 30th Feb', confidence: 0.5 },
      ]),
    ).toEqual([
      { id: 'kd-1', label: 'Tenancy ends', type: 'tenancy_end', date: '2027-12-31', rawText: 'for a term of 1 year', confidence: 0.88 },
      { id: 'kd-2', label: 'Rent due', type: 'rent_due', date: null, rawText: 'rent due on 30th Feb', confidence: 0.5 },
    ]);
  });
});
