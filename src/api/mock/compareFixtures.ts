import type { CompareDocument, CompareResponse, Comparison, DocType, ExplainResponse, Flag, Lang, Severity } from '../schemas';
import { buildAnalyzeResponse, DISCLAIMER, FLAGGED_SALE, FLAGGED_TENANCY, type ResultFixture } from './fixtures';

/** "caution" and "clear" are "mismatch" and "match" without anything that would raise the risk level. */
export type CompareVariant = 'mismatch' | 'match' | 'partial' | 'caution' | 'clear';

export interface CompareFixture {
  variant: CompareVariant;
  docTypes: DocType[];
}

const NOT_FOUND = { value: null, confidence: 0 };

const SURVEY: ResultFixture = {
  docType: 'survey_plan',
  readQuality: 'good',
  fields: {
    parties: { value: 'Owner: Okon Estate Ltd', confidence: 0.9 },
    property: { value: 'Plot at Ikot Ekpene Road, Calabar (450 sqm)', confidence: 0.88 },
    amount: NOT_FOUND,
    duration: NOT_FOUND,
    keyDates: { value: 'Survey date: 12 May 2012', confidence: 0.8 },
    signatures: { firstParty: true, secondParty: null, witness: null },
  },
  flags: [{ id: 'v-beacons', severity: 'medium', quote: null, missing: true }],
  text: {
    en: {
      summary: '',
      flags: {
        'v-beacons': {
          title: 'Beacon numbers are not clear',
          explanation: 'We could not read beacon numbers on this plan.',
          whyItMatters: 'Beacon numbers help a surveyor find the exact plot. Ask for a clearer copy.',
        },
      },
      checklist: [],
    },
    pcm: {
      summary: '',
      flags: {
        'v-beacons': {
          title: 'Beacon numbers no clear',
          explanation: 'We no fit read beacon numbers for dis plan.',
          whyItMatters: 'Beacon numbers dey help surveyor find di exact plot. Ask for clearer copy.',
        },
      },
      checklist: [],
    },
  },
};

const AUTHORITY: ResultFixture = {
  docType: 'authority_letter',
  readQuality: 'fair',
  fields: {
    parties: { value: 'From: Okon family · To: Mr E. Okon', confidence: 0.86 },
    property: { value: 'Family land, Ikot Ekpene Road, Calabar', confidence: 0.8 },
    amount: NOT_FOUND,
    duration: NOT_FOUND,
    keyDates: { value: '3 June 2021', confidence: 0.82 },
    signatures: { firstParty: true, secondParty: true, witness: false },
  },
  flags: [{ id: 'a-scope', severity: 'high', quote: 'to act for the family in all matters', missing: false }],
  text: {
    en: {
      summary: '',
      flags: {
        'a-scope': {
          title: 'Right to sell is not stated clearly',
          explanation: 'The letter says he can act for the family, but it does not mention selling this land.',
          whyItMatters: 'Ask for a letter that names the land and says he may sell it and receive payment.',
        },
      },
      checklist: [],
    },
    pcm: {
      summary: '',
      flags: {
        'a-scope': {
          title: 'E no clear if e fit sell',
          explanation: 'Di letter talk say e fit act for di family, but e no talk about selling dis land.',
          whyItMatters: 'Ask for letter wey mention di land and talk say e fit sell am and collect money.',
        },
      },
      checklist: [],
    },
  },
};

const DOCS: Record<DocType, ResultFixture> = {
  tenancy: FLAGGED_TENANCY,
  sale: FLAGGED_SALE,
  survey_plan: SURVEY,
  authority_letter: AUTHORITY,
};

interface DetailText {
  title: string;
  match: string;
  mismatch: string;
}

interface Detail {
  id: string;
  field: string;
  severity: Severity;
  /** What most documents say. */
  common: { value: string; quote: string };
  /** What the odd one out says in the mismatch fixture. Null: this detail always matches. */
  other: { value: string; quote: string } | null;
  /** Types that never mention this detail. */
  absentIn: DocType[];
  /** Only compared when there are at least this many documents. */
  minDocs: number;
  text: Record<Lang, DetailText>;
}

const DETAILS: Detail[] = [
  {
    id: 'cmp-seller',
    field: 'seller',
    severity: 'high',
    common: { value: 'Mr E. Okon', quote: 'Received by Mr E. Okon' },
    other: { value: 'Okon Estate Ltd', quote: 'Property of Okon Estate Ltd' },
    absentIn: [],
    minDocs: 2,
    text: {
      en: {
        title: 'Name of the seller or owner',
        match: 'The same name appears in the documents.',
        mismatch: 'These details do not match. Ask the seller to explain, and to show how the person and the company are connected.',
      },
      pcm: {
        title: 'Name of di seller or owner',
        match: 'Di same name dey for di documents.',
        mismatch: 'Dis details no match. Ask di seller to explain, and make e show how di person and di company take connect.',
      },
    },
  },
  {
    id: 'cmp-size',
    field: 'plotSize',
    severity: 'high',
    common: { value: '600 sqm', quote: 'measuring approximately 600 square metres' },
    other: { value: '450 sqm', quote: 'AREA = 450.00 SQ. METRES' },
    absentIn: ['authority_letter'],
    minDocs: 2,
    text: {
      en: {
        title: 'Plot size',
        match: 'The documents give the same plot size.',
        mismatch: 'These details do not match. Ask the seller to explain, and ask a surveyor to measure the land before you pay.',
      },
      pcm: {
        title: 'Plot size',
        match: 'Di documents give di same plot size.',
        mismatch: 'Dis details no match. Ask di seller to explain, and make surveyor measure di land before you pay.',
      },
    },
  },
  {
    id: 'cmp-location',
    field: 'location',
    severity: 'low',
    common: { value: 'Ikot Ekpene Road, Calabar', quote: 'situated along Ikot Ekpene Road, Calabar' },
    other: null,
    absentIn: [],
    minDocs: 2,
    text: {
      en: { title: 'Location of the land', match: 'The documents describe the same location.', mismatch: '' },
      pcm: { title: 'Where di land dey', match: 'Di documents describe di same place.', mismatch: '' },
    },
  },
  {
    id: 'cmp-date',
    field: 'documentDate',
    severity: 'medium',
    common: { value: '3 June 2021', quote: 'Dated this 3rd day of June, 2021' },
    other: { value: '12 May 2012', quote: 'Dated 12th May 2012' },
    absentIn: [],
    minDocs: 3,
    text: {
      en: {
        title: 'Date of the documents',
        match: 'The documents have matching dates.',
        mismatch: 'These details do not match. Ask the seller to explain why one document is older than the others.',
      },
      pcm: {
        title: 'Date of di documents',
        match: 'Di documents get matching dates.',
        mismatch: 'Dis details no match. Ask di seller to explain why one document old pass di oda ones.',
      },
    },
  },
  {
    id: 'cmp-price',
    field: 'price',
    severity: 'medium',
    common: { value: 'NGN 4,500,000', quote: 'the sum of NGN 4,500,000' },
    other: { value: 'NGN 5,400,000', quote: 'for a total of N5,400,000' },
    absentIn: ['survey_plan'],
    minDocs: 4,
    text: {
      en: {
        title: 'Price of the land',
        match: 'The documents give the same price.',
        mismatch: 'These details do not match. Ask the seller to explain, and to confirm the price in writing.',
      },
      pcm: {
        title: 'Price of di land',
        match: 'Di documents give di same price.',
        mismatch: 'Dis details no match. Ask di seller to explain, and make e confirm di price for writing.',
      },
    },
  },
];

const UNVERIFIABLE: Record<Lang, string> = {
  en: 'We did not find this in enough documents to compare it. Check it against your originals.',
  pcm: 'We no see dis one for enough documents to compare am. Check am with your original papers.',
};

const CHECKLIST: Record<Lang, string[]> = {
  en: [
    'Ask the seller to explain every detail that does not match, in writing.',
    'Do an official search at the state land registry.',
    "Confirm the survey plan with the state surveyor-general's office.",
    "Ask a lawyer if the sale needs the governor's consent.",
    'Do not pay until the documents agree, or you understand why they do not.',
  ],
  pcm: [
    'Ask di seller to explain every detail wey no match, for writing.',
    'Do official search for di state land registry.',
    'Confirm di survey plan for di state surveyor-general office.',
    "Ask lawyer if di sale need governor's consent.",
    'No pay until di documents agree, or you understand why dem no agree.',
  ],
};

const SUMMARY: Record<Lang, Record<'mismatch' | 'match' | 'partial', string>> = {
  en: {
    mismatch:
      'These papers seem to be about the same land, but some important details are different. Ask the seller to explain each one before you pay.',
    match: 'These papers agree on the details we could compare. That does not prove who owns the land, so still do an official search.',
    partial: 'We could not read one of the papers, so this comparison is not complete. Replace it to compare everything.',
  },
  pcm: {
    mismatch:
      'E be like say dis papers na for di same land, but some important details no be di same. Ask di seller to explain each one before you pay.',
    match: 'Dis papers agree for di details wey we fit compare. Dat one no prove who get di land, so still do official search.',
    partial: 'We no fit read one of di papers, so dis comparison never complete. Change am make we compare everytin.',
  },
};

function buildDocument(docType: DocType, index: number, lang: Lang, unreadable: boolean, hidden: readonly Severity[]): CompareDocument {
  if (unreadable) {
    const error = { code: 'UNREADABLE_IMAGE', message: 'The image is too blurry to read.' };
    return { index, docType, readQuality: 'poor', error, fields: null, flags: [] };
  }
  const { fields, flags, readQuality } = buildAnalyzeResponse(DOCS[docType], lang, 'compare');
  // Flag ids must be unique in the whole response: two documents can have the same type.
  const shown = flags.filter((flag) => !hidden.includes(flag.severity));
  return { index, docType, readQuality, error: null, fields, flags: shown.map((flag): Flag => ({ ...flag, id: `d${index}:${flag.id}` })) };
}

export function buildCompareResponse(fixture: CompareFixture, lang: Lang, requestId: string): CompareResponse {
  const { docTypes } = fixture;
  const lighter = fixture.variant === 'caution' || fixture.variant === 'clear';
  const variant = fixture.variant === 'caution' ? 'mismatch' : fixture.variant === 'clear' ? 'match' : fixture.variant;
  const hidden: Severity[] = fixture.variant === 'clear' ? ['high', 'medium'] : lighter ? ['high'] : [];
  const unreadable = variant === 'partial' ? docTypes.length - 1 : -1;

  const compareDetail = (detail: Detail): Comparison => {
    const holders = docTypes.flatMap((type, i) => (i !== unreadable && !detail.absentIn.includes(type) ? [i] : []));
    // The survey plan is the odd one out if there is one, otherwise the last document is.
    const odd = holders.find((i) => docTypes[i] === 'survey_plan') ?? holders[holders.length - 1];
    const other = variant === 'match' || holders.length < 2 || (lighter && detail.id !== 'cmp-size') ? null : detail.other;
    const status = holders.length < 2 ? 'unverifiable' : other ? 'mismatch' : 'match';
    const text = detail.text[lang];
    return {
      id: detail.id,
      field: detail.field,
      severity: status !== 'mismatch' ? 'low' : lighter ? 'medium' : detail.severity,
      status,
      title: text.title,
      explanation: status === 'unverifiable' ? UNVERIFIABLE[lang] : text[status],
      values: docTypes.map((_, docIndex) => {
        if (!holders.includes(docIndex)) return { docIndex, value: null, quote: null };
        return { docIndex, ...(other && docIndex === odd ? other : detail.common) };
      }),
    };
  };

  return {
    requestId,
    lang,
    documents: docTypes.map((docType, index) => buildDocument(docType, index, lang, index === unreadable, hidden)),
    comparisons: DETAILS.filter((detail) => docTypes.length >= detail.minDocs).map(compareDetail),
    summary: SUMMARY[lang][variant],
    checklist: CHECKLIST[lang].map((text, i) => ({ id: `cmp-check-${i + 1}`, text })),
    disclaimer: DISCLAIMER[lang],
  };
}

export function buildCompareExplanation(fixture: CompareFixture, lang: Lang): ExplainResponse {
  const response = buildCompareResponse(fixture, lang, 'explain');
  return {
    summary: response.summary,
    flags: response.documents.flatMap((doc) =>
      doc.flags.map(({ id, title, explanation, whyItMatters }) => ({ id, title, explanation, ...(whyItMatters ? { whyItMatters } : {}) })),
    ),
    checklist: response.checklist,
    comparisons: response.comparisons.map(({ id, title, explanation }) => ({ id, title, explanation })),
  };
}
