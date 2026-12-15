import type { CompareDocType, TextField } from '../schemas/fields.js';
import { rulesConfig, type RulesConfig } from './config.js';
import { isPresent, quoteOf, type FieldsByDocType, type Severity } from './engine.js';
import { parseAmount } from './sale.js';

/**
 * The comparison engine for /api/compare: plain deterministic code, never a model call.
 * It lines up the same detail across documents and decides match, mismatch or unverifiable.
 * A pair it cannot compare with confidence counts as unverifiable, never as a match.
 * The model only rewrites the wording, in the explain step.
 */

export type ComparisonStatus = 'mismatch' | 'match' | 'unverifiable';
export type ComparisonValue = { docIndex: number; value: string | null; quote: string | null };
export type ComparisonResult = {
  id: string;
  field: string;
  severity: Severity;
  status: ComparisonStatus;
  values: ComparisonValue[];
};

/** One document as the comparison engine sees it. fields is null when the document could not be read. */
export type CompareInputDoc = {
  [D in CompareDocType]: { index: number; docType: D; fields: FieldsByDocType[D] | null };
}[CompareDocType];

type Verdict = 'match' | 'mismatch' | null;
type Pickers = { [D in CompareDocType]?: (f: FieldsByDocType[D]) => TextField };

type Detail = {
  id: string;
  field: string;
  severity: Severity;
  matcher: (a: string, b: string, cfg: RulesConfig) => Verdict;
  pick: Pickers;
  /** Only compared when at least one document has this type, so the detail does not repeat another. */
  requires?: CompareDocType;
};

// ---- matchers ----

const NAME_NOISE = new Set([
  'mr', 'mrs', 'miss', 'ms', 'master', 'madam', 'dr', 'chief', 'alhaji', 'alhaja', 'elder', 'pastor', 'rev', 'prince',
  'princess', 'hon', 'barr', 'engr', 'prof', 'sir', 'lady', 'late', 'hrh', 'otunba', 'oba', 'eze', 'obong', 'ntufam',
  'etubom', 'the', 'of', 'and', 'for', 'on', 'behalf', 'family', 'head', 'representative', 'rep', 'agent', 'attorney',
  'administrator', 'executor', 'trustee', 'accredited', 'principal', 'members', 'member', 'by', 'as', 'owner',
  'vendor', 'seller', 'landlord', 'lessor', 'nee', 'c', 'o',
]);
const COMPANY_MARKERS = new Set(['ltd', 'limited', 'plc', 'company', 'co', 'enterprises', 'ventures', 'inc', 'llc', 'holdings', 'group', 'nig']);

const words = (s: string): string[] =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/**
 * Names match when every word of the shorter name is in the longer one (an initial matches a word
 * with that first letter) and they share at least one whole word. Titles and role words are ignored,
 * so "Mr E. Okon" matches "Emmanuel Okon" and "Okon family" matches "Chief Bassey Okon (family head)".
 * A person never matches a company.
 */
export function compareNames(a: string, b: string): Verdict {
  const parse = (s: string) => {
    const all = words(s);
    const company = all.some((w) => COMPANY_MARKERS.has(w));
    const tokens = all.filter((w) => !NAME_NOISE.has(w) && !COMPANY_MARKERS.has(w) && !/^\d+$/.test(w));
    return { company, tokens };
  };
  const pa = parse(a);
  const pb = parse(b);
  if (pa.tokens.length === 0 || pb.tokens.length === 0) return null;
  if (pa.company !== pb.company) return 'mismatch';

  const [short, long] = pa.tokens.length <= pb.tokens.length ? [pa.tokens, pb.tokens] : [pb.tokens, pa.tokens];
  const covered = short.every((w) => long.some((l) => l === w || (w.length === 1 && l.startsWith(w)) || (l.length === 1 && w.startsWith(l))));
  const sharesWord = short.some((w) => w.length > 1 && long.includes(w));
  return covered && sharesWord ? 'match' : 'mismatch';
}

const LOCATION_NOISE = new Set([
  'along', 'at', 'situate', 'situated', 'lying', 'being', 'in', 'of', 'the', 'road', 'rd', 'street', 'st', 'close',
  'avenue', 'ave', 'crescent', 'lane', 'way', 'drive', 'layout', 'area', 'lga', 'local', 'government', 'state', 'by',
  'off', 'no', 'plot', 'plots', 'near', 'opposite', 'behind', 'beside', 'and', 'land', 'property', 'piece', 'parcel',
  'known', 'as', 'called', 'village', 'town', 'community', 'flat', 'unit', 'block', 'apartment', 'bedroom', 'house',
  'building', 'shop', 'nigeria', 'sqm', 'square', 'metres', 'meters', 'm', 'ft', 'feet', 'all', 'that', 'a', 'an',
]);

/**
 * Locations match when enough of the shorter description's words appear in the other.
 * Street numbers count: when both give numbers and share none, they are different places.
 */
export function compareLocations(a: string, b: string, cfg: RulesConfig = rulesConfig): Verdict {
  const parse = (s: string) => words(s).filter((w) => !LOCATION_NOISE.has(w));
  const ta = parse(a);
  const tb = parse(b);
  const na = ta.filter((w) => /^\d+$/.test(w));
  const nb = tb.filter((w) => /^\d+$/.test(w));
  const wa = new Set(ta.filter((w) => !/^\d+$/.test(w)));
  const wb = new Set(tb.filter((w) => !/^\d+$/.test(w)));
  if (wa.size === 0 || wb.size === 0) return null;

  if (na.length > 0 && nb.length > 0 && !na.some((n) => nb.includes(n))) return 'mismatch';
  const shared = [...wa].filter((w) => wb.has(w)).length;
  return shared / Math.min(wa.size, wb.size) >= cfg.locationOverlap ? 'match' : 'mismatch';
}

const SQ_FT = 0.092903;
const NUMBER_WORDS: Record<string, number> = {
  quarter: 0.25, half: 0.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, '1/2': 0.5, '1/4': 0.25,
};
const num = (s: string | undefined) => Number((s ?? '').replace(/,/g, ''));

export type Area = { sqm: number } | { plots: number };

/** Reads a plot size: square metres, hectares, acres, square feet, "60ft by 120ft", or a number of plots. */
export function parseArea(text: string | null | undefined): Area | null {
  if (!text) return null;
  const t = text.toLowerCase();
  let m: RegExpMatchArray | null;

  if ((m = t.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:sq\.?\s*m(?:etres?|eters?|trs?)?\b|sqm\b|m2\b|m²|square\s*met(?:re|er)s?)/))) {
    return { sqm: num(m[1]) };
  }
  if ((m = t.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:sq\.?\s*f(?:ee|oo)?t|square\s*f(?:ee|oo)t|ft2|ft²)/))) {
    return { sqm: num(m[1]) * SQ_FT };
  }
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:ha\b|hectares?)/))) return { sqm: num(m[1]) * 10_000 };
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*acres?\b/))) return { sqm: num(m[1]) * 4046.86 };
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')/))) {
    return { sqm: num(m[1]) * num(m[2]) * SQ_FT };
  }
  if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?)?\s*(?:x|by|×)\s*(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?)\b/))) {
    return { sqm: num(m[1]) * num(m[2]) };
  }
  if ((m = t.match(/\b(quarter|half|one|two|three|four|five|six|1\/2|1\/4|\d+(?:\.\d+)?)\s*(?:\(\s*\d+\s*\)\s*)?(?:of\s+an?\s+)?plots?\b/))) {
    const key = m[1] ?? '';
    const count = NUMBER_WORDS[key] ?? num(key);
    return Number.isFinite(count) && count > 0 ? { plots: count } : null;
  }
  return null;
}

/** Plot sizes match within cfg.areaTolerance. Square metres and "plots" cannot be compared: a plot differs by state. */
export function compareAreas(a: string, b: string, cfg: RulesConfig = rulesConfig): Verdict {
  const pa = parseArea(a);
  const pb = parseArea(b);
  if (!pa || !pb) return null;
  if ('sqm' in pa && 'sqm' in pb) {
    if (pa.sqm <= 0 || pb.sqm <= 0) return null;
    return Math.abs(pa.sqm - pb.sqm) / Math.max(pa.sqm, pb.sqm) <= cfg.areaTolerance ? 'match' : 'mismatch';
  }
  if ('plots' in pa && 'plots' in pb) return pa.plots === pb.plots ? 'match' : 'mismatch';
  return null;
}

export function compareAmounts(a: string, b: string, cfg: RulesConfig = rulesConfig): Verdict {
  const pa = parseAmount(a);
  const pb = parseAmount(b);
  if (!pa || !pb) return null;
  if (pa.currency && pb.currency && pa.currency !== pb.currency) return 'mismatch';
  return Math.abs(pa.value - pb.value) / Math.max(pa.value, pb.value) <= cfg.amountTolerance ? 'match' : 'mismatch';
}

// ---- the details compared ----

export const COMPARED_DETAILS: Detail[] = [
  {
    id: 'cmp-seller',
    field: 'seller',
    severity: 'high',
    matcher: compareNames,
    pick: { tenancy: (f) => f.landlord, sale: (f) => f.seller, survey_plan: (f) => f.ownerName },
  },
  {
    id: 'cmp-authority',
    field: 'authorisedPerson',
    severity: 'high',
    matcher: compareNames,
    pick: { sale: (f) => f.seller, authority_letter: (f) => f.attorney },
    requires: 'authority_letter',
  },
  {
    id: 'cmp-owner',
    field: 'owner',
    severity: 'high',
    matcher: compareNames,
    pick: { survey_plan: (f) => f.ownerName, authority_letter: (f) => f.grantor },
    requires: 'authority_letter',
  },
  {
    id: 'cmp-buyer',
    field: 'buyer',
    severity: 'medium',
    matcher: compareNames,
    pick: { tenancy: (f) => f.tenant, sale: (f) => f.buyer },
  },
  {
    id: 'cmp-location',
    field: 'location',
    severity: 'medium',
    matcher: compareLocations,
    pick: {
      tenancy: (f) => f.property,
      sale: (f) => f.property,
      survey_plan: (f) => f.location,
      authority_letter: (f) => f.property,
    },
  },
  {
    id: 'cmp-plot-size',
    field: 'plotSize',
    severity: 'high',
    matcher: compareAreas,
    pick: { sale: (f) => f.plotSize, survey_plan: (f) => f.plotSize },
  },
  { id: 'cmp-price', field: 'price', severity: 'medium', matcher: compareAmounts, pick: { sale: (f) => f.price } },
  { id: 'cmp-rent', field: 'rent', severity: 'medium', matcher: compareAmounts, pick: { tenancy: (f) => f.rentAmount } },
];

function pickField(detail: Detail, doc: CompareInputDoc): TextField | undefined {
  const pick = detail.pick[doc.docType] as ((f: unknown) => TextField) | undefined;
  return pick && doc.fields ? pick(doc.fields) : undefined;
}

/**
 * Compares every detail held by at least two of the documents (an unreadable document still holds
 * the details of its type, so they show as unverifiable). Values list every document, in order.
 */
export function compareDocuments(docs: readonly CompareInputDoc[], cfg: RulesConfig = rulesConfig): ComparisonResult[] {
  const results: ComparisonResult[] = [];
  for (const detail of COMPARED_DETAILS) {
    const holders = docs.filter((d) => detail.pick[d.docType] !== undefined);
    if (holders.length < 2) continue;
    if (detail.requires && !holders.some((d) => d.docType === detail.requires)) continue;

    const values: ComparisonValue[] = docs.map((doc) => {
      const field = pickField(detail, doc);
      if (!field || !isPresent(field, cfg)) return { docIndex: doc.index, value: null, quote: null };
      return { docIndex: doc.index, value: (field.value ?? '').trim(), quote: quoteOf(field) };
    });

    const present = values.filter((v): v is ComparisonValue & { value: string } =>
      v.value !== null && holders.some((h) => h.index === v.docIndex),
    );

    let status: ComparisonStatus;
    if (present.length < 2) {
      status = 'unverifiable';
    } else {
      const verdicts: Verdict[] = [];
      for (let i = 0; i < present.length; i++) {
        for (let j = i + 1; j < present.length; j++) {
          verdicts.push(detail.matcher((present[i] as { value: string }).value, (present[j] as { value: string }).value, cfg));
        }
      }
      if (verdicts.includes('mismatch')) status = 'mismatch';
      else if (verdicts.includes(null) || present.length < holders.length) status = 'unverifiable';
      else status = 'match';
    }

    results.push({
      id: detail.id,
      field: detail.field,
      severity: status === 'mismatch' ? detail.severity : 'low',
      status,
      values,
    });
  }
  return results;
}

// ---- static English copy (the explain step rewrites it; it is also the fallback) ----

type DetailCopy = { title: string; match: string; mismatch: string };

const COPY: Record<string, DetailCopy> = {
  'cmp-seller': {
    title: 'Name of the seller, landlord or owner',
    match: 'The same name appears in the documents.',
    mismatch:
      'These names do not match. There can be a simple reason, such as land held by a family or a company, but ask {party} to explain how they are connected.',
  },
  'cmp-authority': {
    title: 'Person selling and person given authority',
    match: 'The person selling is the person named in the authority letter.',
    mismatch: 'The person selling is not the person named in the authority letter. Ask {party} to explain, and to show a letter that names them.',
  },
  'cmp-owner': {
    title: 'Owner on the survey plan and on the authority letter',
    match: 'The owner on the survey plan is the one who gave the authority.',
    mismatch: 'The owner on the survey plan is not the one who gave the authority. Ask {party} to explain how they are connected.',
  },
  'cmp-buyer': {
    title: 'Name of the buyer or tenant',
    match: 'The same name appears in the documents.',
    mismatch: 'These names do not match. Ask {party} to correct the documents so your name is the same on each.',
  },
  'cmp-location': {
    title: 'Location of the property',
    match: 'The documents describe the same location.',
    mismatch: 'These details do not match. Ask {party} to explain, and visit the land to check where it is.',
  },
  'cmp-plot-size': {
    title: 'Plot size',
    match: 'The documents give the same plot size.',
    mismatch: 'These details do not match. Ask {party} to explain, and ask a surveyor to measure the land before you pay.',
  },
  'cmp-price': {
    title: 'Price of the land',
    match: 'The documents give the same price.',
    mismatch: 'These details do not match. Ask {party} to explain, and to confirm the price in writing.',
  },
  'cmp-rent': {
    title: 'Rent amount',
    match: 'The documents give the same rent.',
    mismatch: 'These details do not match. Ask {party} to explain, and to confirm the rent in writing.',
  },
};

export const UNVERIFIABLE_COPY = 'We could not find or compare this in every document. Check it against your original papers.';

/** "the landlord" when every document is a tenancy agreement, otherwise "the seller". */
export function otherParty(docTypes: readonly CompareDocType[]): string {
  return docTypes.every((t) => t === 'tenancy') ? 'the landlord' : 'the seller';
}

export function comparisonCopy(id: string, status: ComparisonStatus, party: string): { title: string; explanation: string } {
  const copy = COPY[id];
  const title = copy?.title ?? id;
  if (!copy || status === 'unverifiable') return { title, explanation: UNVERIFIABLE_COPY };
  return { title, explanation: copy[status].replace('{party}', party) };
}
