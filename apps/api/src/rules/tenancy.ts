import { TENANCY_CLAUSE_FIELDS, type TenancyClauseField, type TenancyFields } from '../schemas/tenancy.js';
import type { TextField } from '../schemas/fields.js';
import type { RulesConfig } from './config.js';
import {
  MISSING,
  containsPhrase,
  containsStem,
  fieldText,
  isPresent,
  isSigned,
  matches,
  quoteOf,
  quoted,
  sentences,
  type FiredFlag,
  type Rule,
} from './engine.js';
import { parseNoticeDays, parsePeriodDays } from './noticeParser.js';
import { parseAmount } from './sale.js';

const hasDigit = (s: string) => /\d/.test(s);

function isYearly(f: TenancyFields, cfg: RulesConfig): boolean {
  return [f.rentFrequency, f.duration, f.rentAmount].some(
    (field) => isPresent(field, cfg) && containsPhrase(fieldText(field), cfg.yearlyPhrases),
  );
}

function hasRentFrequency(f: TenancyFields, cfg: RulesConfig): boolean {
  if (isPresent(f.rentFrequency, cfg)) return true;
  return (
    isPresent(f.rentAmount, cfg) &&
    /\b(per|a|each|every)\s+(year|annum|month|quarter|week)\b|\bp\.?\s?a\.?\b|\b(yearly|annually|monthly|quarterly)\b/i.test(
      fieldText(f.rentAmount),
    )
  );
}

const textOf = (field: TextField, cfg: RulesConfig): string | null => (isPresent(field, cfg) ? fieldText(field) : null);

function advanceDays(f: TenancyFields, cfg: RulesConfig): number | null {
  const text = textOf(f.advancePayment, cfg);
  if (!text) return null;
  const days = parsePeriodDays(text, 'longest');
  if (days !== null) return days;
  if (!isYearly(f, cfg) || !isPresent(f.rentAmount, cfg)) return null;
  const advance = parseAmount(text);
  const rent = parseAmount(fieldText(f.rentAmount));
  if (!advance || !rent || rent.value <= 0) return null;
  if (advance.currency && rent.currency && advance.currency !== rent.currency) return null;
  return Math.round((advance.value / rent.value) * 365);
}

const tenantSentences = (text: string, cfg: RulesConfig) =>
  sentences(text).filter((s) => containsStem(s, cfg.tenantWords) && !containsStem(s, cfg.landlordWords));

const percentages = (text: string) =>
  [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|per\s*cent|percent)/gi)].map((m) => Number(m[1])).filter(Number.isFinite);

export const tenancyRules: Array<Rule<TenancyFields>> = [
  {
    id: 'T-PARTIES-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.landlord, cfg) || !isPresent(f.tenant, cfg) ? MISSING : null),
  },
  {
    id: 'T-PROPERTY-VAGUE',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.property, cfg)) return MISSING;
      const text = fieldText(f.property).replace(new RegExp(cfg.roomCountPattern, 'gi'), ' ');
      return hasDigit(text) || containsPhrase(text, cfg.addressHints) ? null : quoted(f.property);
    },
  },
  {
    id: 'T-DURATION-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.duration, cfg) ? MISSING : null),
  },
  {
    id: 'T-START-DATE-MISSING',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.startDate, cfg) ? MISSING : null),
  },
  {
    id: 'T-RENT-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.rentAmount, cfg) || !hasRentFrequency(f, cfg) ? MISSING : null),
  },
  {
    id: 'T-ADVANCE-EXCESSIVE',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      const days = advanceDays(f, cfg);
      return days !== null && days > cfg.maxAdvanceDays ? quoted(f.advancePayment) : null;
    },
  },
  {
    id: 'T-CONTRADICTION',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      const advance = advanceDays(f, cfg);
      const term = parsePeriodDays(textOf(f.duration, cfg), 'longest');
      if (advance !== null && term !== null && advance > term + cfg.contradictionSlackDays) return quoted(f.advancePayment);
      return isPresent(f.conflictNote, cfg) ? quoted(f.conflictNote) : null;
    },
  },
  {
    id: 'T-RENT-DISCRETION',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.rentReviewClause, cfg)) return null;
      const text = fieldText(f.rentReviewClause);
      const unilateral =
        containsPhrase(text, cfg.rentDiscretionPhrases) && !containsPhrase(text, cfg.rentReviewMutualPhrases);
      return unilateral ? quoted(f.rentReviewClause) : null;
    },
  },
  {
    id: 'T-AUTO-RENEW',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.renewalClause, cfg);
      if (!text || !containsPhrase(text, cfg.autoRenewPhrases)) return null;
      const landlordSetsRent =
        (containsPhrase(text, cfg.landlordRentPhrases) || containsPhrase(text, cfg.rentDiscretionPhrases)) &&
        !containsPhrase(text, cfg.rentReviewMutualPhrases);
      return landlordSetsRent ? quoted(f.renewalClause) : null;
    },
  },
  {
    id: 'T-NOTICE-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) =>
      !isPresent(f.noticePeriod, cfg) && !isPresent(f.landlordNoticePeriod, cfg) && !isPresent(f.tenantNoticePeriod, cfg)
        ? MISSING
        : null,
  },
  {
    id: 'T-NOTICE-SHORT',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isYearly(f, cfg)) return null;
      for (const field of [f.noticePeriod, f.landlordNoticePeriod]) {
        const days = parseNoticeDays(textOf(field, cfg));
        if (days !== null && days < cfg.minNoticeDaysYearly) return quoted(field);
      }
      return null;
    },
  },
  {
    id: 'T-NOTICE-UNEQUAL',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      const landlord = parseNoticeDays(textOf(f.landlordNoticePeriod, cfg));
      const tenant = parseNoticeDays(textOf(f.tenantNoticePeriod, cfg));
      if (landlord === null || tenant === null) return null;
      const [short, long] = landlord < tenant ? [landlord, tenant] : [tenant, landlord];
      const unequal = long >= short * cfg.noticeUnequalRatio && long - short >= cfg.noticeUnequalMinDiffDays;
      return unequal ? quoted(landlord < tenant ? f.landlordNoticePeriod : f.tenantNoticePeriod) : null;
    },
  },
  {
    id: 'T-DEPOSIT-NONREFUNDABLE',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.depositClause, cfg);
      return text && containsStem(text, cfg.depositNonRefundablePhrases) ? quoted(f.depositClause) : null;
    },
  },
  {
    id: 'T-DEPOSIT-UNCLEAR',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.depositClause, cfg)) return null;
      const text = fieldText(f.depositClause);
      if (containsStem(text, cfg.depositNonRefundablePhrases)) return null;
      return containsStem(text, cfg.depositRefundPhrases) ? null : quoted(f.depositClause);
    },
  },
  {
    id: 'T-FEES-EXCESSIVE',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.feesClause, cfg);
      if (!text) return null;
      // One copy of the clause only: fieldText joins value and sourceText, which would count each fee twice.
      const pcts = percentages(f.feesClause.sourceText?.trim() || f.feesClause.value || '');
      if (pcts.some((p) => p > cfg.maxFeePercent)) return quoted(f.feesClause);
      if (pcts.reduce((a, b) => a + b, 0) > cfg.maxTotalFeesPercent) return quoted(f.feesClause);
      if (containsStem(text, cfg.extraLevyStems)) return quoted(f.feesClause);
      const fee = parseAmount(text);
      const rent = isYearly(f, cfg) && isPresent(f.rentAmount, cfg) ? parseAmount(fieldText(f.rentAmount)) : null;
      if (fee && rent && rent.value > 0 && (fee.value / rent.value) * 100 > cfg.maxTotalFeesPercent) return quoted(f.feesClause);
      return null;
    },
  },
  {
    id: 'T-NO-RECEIPT',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.paymentClause, cfg);
      if (!text) return null;
      if (cfg.noReceiptPatterns.some((p) => matches(text, p))) return quoted(f.paymentClause);
      return containsPhrase(text, cfg.cashPhrases) && !/\breceipt/i.test(text) ? quoted(f.paymentClause) : null;
    },
  },
  {
    id: 'T-REPAIRS-UNCLEAR',
    severity: 'low',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.repairsClause, cfg) ? MISSING : null),
  },
  {
    id: 'T-REPAIRS-STRUCTURAL',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.repairsClause, cfg);
      if (!text) return null;
      return tenantSentences(text, cfg).some((s) => containsStem(s, cfg.structuralRepairStems)) ? quoted(f.repairsClause) : null;
    },
  },
  {
    id: 'T-ENTRY-NO-NOTICE',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.entryClause, cfg);
      if (!text) return null;
      const fires = sentences(text).some(
        (s) =>
          containsPhrase(s, cfg.entryNoNoticePhrases) ||
          (containsPhrase(s, cfg.entryAnyTimePhrases) && !containsStem(s, cfg.entryNoticeWords)),
      );
      return fires ? quoted(f.entryClause) : null;
    },
  },
  {
    id: 'T-TERMINATION-FORFEIT',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.terminationClause, cfg);
      if (!text) return null;
      if (containsPhrase(text, cfg.noRefundPhrases)) return quoted(f.terminationClause);
      const atWill = containsPhrase(text, cfg.anyTimeTerminationPhrases) && !/\b(refund|return|repay|balance)/i.test(text);
      return atWill ? quoted(f.terminationClause) : null;
    },
  },
  {
    id: 'T-RIGHTS-WAIVED',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      for (const field of [f.disputeClause, f.terminationClause]) {
        const text = textOf(field, cfg);
        if (!text) continue;
        if (matches(text, cfg.landlordFinalPattern)) return quoted(field);
        if (sentences(text).some((s) => matches(s, cfg.waiverPattern) && matches(s, cfg.courtPattern))) return quoted(field);
      }
      return null;
    },
  },
  {
    id: 'T-RESTRICTIONS-UNUSUAL',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.restrictionsClause, cfg);
      if (!text) return null;
      const fires = sentences(text).some(
        (s) => matches(s, cfg.curfewPattern) || (matches(s, cfg.prohibitionPattern) && matches(s, cfg.personalLifePattern)),
      );
      return fires ? quoted(f.restrictionsClause) : null;
    },
  },
  {
    id: 'T-PRIOR-BILLS',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      const text = textOf(f.utilitiesClause, cfg);
      if (!text) return null;
      const fires = sentences(text).some((s) => matches(s, cfg.priorWordsPattern) && matches(s, cfg.billWordsPattern));
      return fires ? quoted(f.utilitiesClause) : null;
    },
  },
  {
    id: 'T-SIG-LANDLORD',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isSigned(f.signatures.landlord, cfg) ? MISSING : null),
  },
  {
    id: 'T-SIG-TENANT',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => (!isSigned(f.signatures.tenant, cfg) ? MISSING : null),
  },
  {
    id: 'T-WITNESS-MISSING',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) =>
      !isSigned(f.signatures.witness, cfg) || !isPresent(f.witnessName, cfg) || f.blankWitnessLine ? MISSING : null,
  },
  {
    id: 'T-DATE-MISSING',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.documentDate, cfg) ? MISSING : null),
  },
];

export const TENANCY_FALLBACK: Record<TenancyClauseField, { id: string; coveredBy: readonly string[] }> = {
  rentReviewClause: { id: 'T-UNFAIR-RENT-REVIEW', coveredBy: ['T-RENT-DISCRETION'] },
  depositClause: { id: 'T-UNFAIR-DEPOSIT', coveredBy: ['T-DEPOSIT-NONREFUNDABLE', 'T-DEPOSIT-UNCLEAR'] },
  repairsClause: { id: 'T-UNFAIR-REPAIRS', coveredBy: ['T-REPAIRS-STRUCTURAL'] },
  noticePeriod: { id: 'T-UNFAIR-NOTICE', coveredBy: ['T-NOTICE-SHORT', 'T-NOTICE-UNEQUAL'] },
  advancePayment: { id: 'T-UNFAIR-ADVANCE', coveredBy: ['T-ADVANCE-EXCESSIVE', 'T-CONTRADICTION'] },
  feesClause: { id: 'T-UNFAIR-FEES', coveredBy: ['T-FEES-EXCESSIVE'] },
  paymentClause: { id: 'T-UNFAIR-PAYMENT', coveredBy: ['T-NO-RECEIPT'] },
  entryClause: { id: 'T-UNFAIR-ENTRY', coveredBy: ['T-ENTRY-NO-NOTICE'] },
  terminationClause: { id: 'T-UNFAIR-TERMINATION', coveredBy: ['T-TERMINATION-FORFEIT', 'T-RIGHTS-WAIVED'] },
  renewalClause: { id: 'T-UNFAIR-RENEWAL', coveredBy: ['T-AUTO-RENEW'] },
  disputeClause: { id: 'T-UNFAIR-DISPUTE', coveredBy: ['T-RIGHTS-WAIVED'] },
  restrictionsClause: { id: 'T-UNFAIR-RESTRICTIONS', coveredBy: ['T-RESTRICTIONS-UNUSUAL'] },
  utilitiesClause: { id: 'T-UNFAIR-UTILITIES', coveredBy: ['T-PRIOR-BILLS'] },
};

export const tenancyFallbackIds = (): string[] => TENANCY_CLAUSE_FIELDS.map((field) => TENANCY_FALLBACK[field].id);

export function tenancyFallbackFlags(f: TenancyFields, firedIds: ReadonlySet<string>, cfg: RulesConfig): FiredFlag[] {
  const out: FiredFlag[] = [];
  const seen = new Set<string>();
  for (const { field, reason } of f.unfairClauses ?? []) {
    const fallback = TENANCY_FALLBACK[field];
    if (!fallback || seen.has(field)) continue;
    seen.add(field);
    const clause = f[field];
    if (!isPresent(clause, cfg) || fallback.coveredBy.some((id) => firedIds.has(id))) continue;
    const trimmed = reason.trim().slice(0, 300);
    out.push({
      id: fallback.id,
      severity: 'medium',
      quote: quoteOf(clause),
      missing: false,
      ...(trimmed ? { reason: trimmed } : {}),
    });
  }
  const order = tenancyFallbackIds();
  return out.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}
