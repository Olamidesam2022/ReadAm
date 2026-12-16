import type { AuthorityLetterFields } from '../schemas/authorityLetter.js';
import type { CompareDocType, SignatureField, TextField } from '../schemas/fields.js';
import type { SaleFields } from '../schemas/sale.js';
import type { SurveyPlanFields } from '../schemas/surveyPlan.js';
import type { TenancyFields } from '../schemas/tenancy.js';
import { authorityLetterRules } from './authorityLetter.js';
import { rulesConfig, type RulesConfig } from './config.js';
import { saleRules } from './sale.js';
import { surveyPlanRules } from './surveyPlan.js';
import { tenancyFallbackFlags, tenancyFallbackIds, tenancyRules } from './tenancy.js';

/**
 * The rule engine: plain deterministic code, never a model call.
 * Same input, same output (backend tab section 6).
 */

export type Severity = 'high' | 'medium' | 'low';
export type RuleHit = { quote: string | null; missing: boolean };

export type Rule<F> = {
  id: string;
  severity: Severity;
  docType: CompareDocType;
  test: (f: F, cfg: RulesConfig) => RuleHit | null;
};

export type FiredFlag = {
  id: string;
  severity: Severity;
  quote: string | null;
  missing: boolean;
  /** Fallback flags only: the extraction model's one-line reason, passed to the explain step. Never sent to the client. */
  reason?: string;
};

// ---- helpers shared by the rule files ----

/** A field counts as present only if it has text and enough confidence. */
export function isPresent(field: TextField, cfg: RulesConfig): boolean {
  return field.value !== null && field.value.trim() !== '' && field.confidence >= cfg.minConfidence;
}

export function isSigned(sig: SignatureField, cfg: RulesConfig): boolean {
  return sig.present && sig.confidence >= cfg.minConfidence;
}

/** The verbatim text to quote for a field: its source text, else its value. */
export function quoteOf(field: TextField): string | null {
  const q = field.sourceText?.trim() || field.value?.trim();
  return q ? q : null;
}

export const MISSING: RuleHit = { quote: null, missing: true };
export const quoted = (field: TextField): RuleHit => ({ quote: quoteOf(field), missing: false });

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A case-insensitive test of a regex source string from the config. */
export const matches = (text: string | null | undefined, pattern: string): boolean => !!text && new RegExp(pattern, 'i').test(text);

/** Splits a clause into sentences or parts (on . ; : and new lines), so words are matched within one part. */
export const sentences = (text: string): string[] =>
  text
    .split(/(?<!\b(?:no|st|rd|mr|mrs|dr|ave))(?:\.(?!\d)|[;:\n])+/i)
    .map((s) => s.trim())
    .filter(Boolean);

/** Case-insensitive phrase match on word boundaries, so "agent" does not match "management". */
export function containsPhrase(haystack: string | null | undefined, phrases: readonly string[]): boolean {
  if (!haystack) return false;
  return phrases.some((p) => {
    const start = /^\w/.test(p) ? '\\b' : '';
    const end = /\w$/.test(p) ? '\\b' : '';
    return new RegExp(`${start}${escapeRegExp(p)}${end}`, 'i').test(haystack);
  });
}

/** Like containsPhrase, but matches word starts only, so "refund" also matches "refunded" and "refundable". */
export function containsStem(haystack: string | null | undefined, stems: readonly string[]): boolean {
  if (!haystack) return false;
  return stems.some((stem) => new RegExp(`\\b${escapeRegExp(stem)}`, 'i').test(haystack));
}

export const fieldText = (field: TextField): string => `${field.value ?? ''} ${field.sourceText ?? ''}`.trim();

/** All extracted text: the corpus every quote must come from. */
function extractedTexts(fields: object): string[] {
  const out: string[] = [];
  for (const value of Object.values(fields)) {
    if (value && typeof value === 'object') {
      if ('value' in value && typeof value.value === 'string') out.push(value.value);
      if ('sourceText' in value && typeof value.sourceText === 'string') out.push(value.sourceText);
    }
  }
  return out;
}

// ---- evaluation ----

export type FieldsByDocType = {
  tenancy: TenancyFields;
  sale: SaleFields;
  survey_plan: SurveyPlanFields;
  authority_letter: AuthorityLetterFields;
};

const RULES: { [D in CompareDocType]: Array<Rule<FieldsByDocType[D]>> } = {
  tenancy: tenancyRules,
  sale: saleRules,
  survey_plan: surveyPlanRules,
  authority_letter: authorityLetterRules,
};

export function evaluate<D extends CompareDocType>(
  docType: D,
  fields: FieldsByDocType[D],
  cfg: RulesConfig = rulesConfig,
): FiredFlag[] {
  const rules = RULES[docType] as Array<Rule<FieldsByDocType[D]>>;
  const hits = rules.map((rule) => ({ rule, hit: rule.test(fields, cfg) }));

  const corpus = extractedTexts(fields);
  // A quote must be a substring of the extracted text. Anything else is dropped, never shown.
  const checkQuote = (q: string | null) => (q !== null && corpus.some((t) => t.includes(q)) ? q : null);
  const fired: FiredFlag[] = [];
  for (const { rule, hit } of hits) {
    if (!hit) continue;
    fired.push({ id: rule.id, severity: rule.severity, quote: checkQuote(hit.quote), missing: hit.missing });
  }

  // Tenancy: clauses the extraction model judged clearly unfair, where no rule above covers them.
  if (docType === 'tenancy') {
    const firedIds = new Set(fired.map((f) => f.id));
    for (const flag of tenancyFallbackFlags(fields as TenancyFields, firedIds, cfg)) {
      fired.push({ ...flag, quote: checkQuote(flag.quote) });
    }
  }
  return fired;
}

/** Ids of the fallback flags (T-UNFAIR-*), which are not rules of their own. */
export function listFallbackFlagIds(): string[] {
  return tenancyFallbackIds();
}

/** Every rule's id, severity and docType. A function, so the rule files can import helpers from here. */
export function listRules(): Array<{ id: string; severity: Severity; docType: CompareDocType }> {
  return [...tenancyRules, ...saleRules, ...surveyPlanRules, ...authorityLetterRules].map(({ id, severity, docType }) => ({
    id,
    severity,
    docType,
  }));
}
