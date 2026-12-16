import { compareDocFields, type CompareDocument, type Comparison, type Flag, type ReadQuality, type Severity, type TypedFields } from '../api/schemas';
import type { Strings } from './i18n';
import { countMissingCoreFields } from './fields';
import { RISK_RULES } from './riskRules';

export type RiskLevel = 'stop' | 'caution' | 'clear' | 'unreadable';
export type SeverityCounts = Record<Severity, number>;

type RiskFlag = Pick<Flag, 'id' | 'severity'>;
type RiskComparison = Pick<Comparison, 'severity' | 'status'>;
type RiskDocument = CompareDocument;

export function countSeverities(items: ReadonlyArray<{ severity: Severity }>): SeverityCounts {
  const counts: SeverityCounts = { high: 0, medium: 0, low: 0 };
  for (const item of items) counts[item.severity] += 1;
  return counts;
}

/** In a comparison, flag ids may start with the document, as in "d1:S-SIG-SELLER". */
export function isCritical(flag: RiskFlag): boolean {
  return flag.severity === 'high' && RISK_RULES.stop.criticalFlagIds.includes(flag.id.slice(flag.id.lastIndexOf(':') + 1));
}

/** The document type says which main details to expect: a receipt of sale, for example, never has a duration. */
export function isUnreadable(typed: TypedFields, readQuality: ReadQuality): boolean {
  return (
    RISK_RULES.unreadable.readQualities.includes(readQuality) ||
    countMissingCoreFields(typed) > RISK_RULES.unreadable.maxEmptyFields
  );
}

function levelFromFlags(flags: readonly RiskFlag[]): Exclude<RiskLevel, 'unreadable'> {
  const { high, medium } = countSeverities(flags);
  if (high >= RISK_RULES.stop.highFlags || flags.some(isCritical)) return 'stop';
  if (high >= RISK_RULES.caution.highFlags || medium >= RISK_RULES.caution.mediumFlags) return 'caution';
  return 'clear';
}

/**
 * Whether one result gets the positive "No major problems found" state. It goes only by the severities
 * of the flags the API sent, never by flag ids. A document we could not fully read never gets it.
 */
export function hasNoMajorProblems(flags: readonly RiskFlag[], level: RiskLevel): boolean {
  if (level === 'unreadable') return false;
  const { high, medium } = countSeverities(flags);
  return high === 0 && medium <= RISK_RULES.noMajorProblems.maxMediumFlags;
}

/** The level for one document. */
export function getRiskLevel(flags: readonly RiskFlag[], typed: TypedFields, readQuality: ReadQuality): RiskLevel {
  return isUnreadable(typed, readQuality) ? 'unreadable' : levelFromFlags(flags);
}

function isDocumentUnreadable(doc: RiskDocument): boolean {
  const typed = compareDocFields(doc);
  return doc.error !== null || typed === null || isUnreadable(typed, doc.readQuality);
}

const isMismatch = (item: RiskComparison) => item.status === 'mismatch';
const isCompared = (item: RiskComparison) => item.status !== 'unverifiable';

/** The level for a whole comparison: the flags of every document together, plus the mismatches. */
export function getCompareRiskLevel(documents: readonly RiskDocument[], comparisons: readonly RiskComparison[]): RiskLevel {
  if (documents.some(isDocumentUnreadable)) return 'unreadable';
  const mismatches = comparisons.filter(isMismatch);
  const fromFlags = levelFromFlags(documents.flatMap((doc) => doc.flags));
  if (fromFlags === 'stop' || mismatches.some((item) => RISK_RULES.stop.mismatchSeverities.includes(item.severity))) return 'stop';
  if (fromFlags === 'caution' || mismatches.length >= RISK_RULES.caution.mismatches) return 'caution';
  // If nothing could be compared, there is nothing to be reassured about.
  return comparisons.some(isCompared) ? 'clear' : 'unreadable';
}

/** A risk level in words, ready for the page, the copied text, the PDF and reading aloud. */
export interface RiskView {
  level: RiskLevel;
  title: string;
  reason: string;
  next: string;
  counts: SeverityCounts;
}

type SingleResult = TypedFields & {
  flags: readonly RiskFlag[];
  readQuality: ReadQuality;
};

export function describeRisk(result: SingleResult, t: Strings): RiskView {
  const { flags, readQuality } = result;
  const { levels, reasons } = t.risk;
  const level = getRiskLevel(flags, result, readQuality);
  const counts = countSeverities(flags);
  let reason: string;
  switch (level) {
    case 'stop':
      reason = counts.high >= RISK_RULES.stop.highFlags ? reasons.issues(counts.high, 0) : reasons.critical;
      break;
    case 'caution':
      reason = reasons.issues(counts.high, counts.medium);
      break;
    case 'clear':
      reason = reasons.clear;
      break;
    case 'unreadable':
      reason = RISK_RULES.unreadable.readQualities.includes(readQuality) ? reasons.hardToRead : reasons.manyMissing;
  }
  return { level, reason, counts, ...levels[level] };
}

export function describeCompareRisk(documents: readonly RiskDocument[], comparisons: readonly RiskComparison[], t: Strings): RiskView {
  const { levels, compareUnreadable, compareReasons } = t.risk;
  const level = getCompareRiskLevel(documents, comparisons);
  const mismatches = comparisons.filter(isMismatch);
  const flags = documents.flatMap((doc) => doc.flags);
  const unreadable = documents.filter(isDocumentUnreadable).length;

  const reason: string[] = [];
  if (unreadable > 0) reason.push(compareReasons.unreadable(unreadable, documents.length));
  if (mismatches.length > 0) {
    reason.push(compareReasons.mismatches(mismatches.length, documents.length));
  } else if (unreadable === 0) {
    reason.push(comparisons.some(isCompared) ? compareReasons.noMismatches : compareReasons.notCompared);
    const { high, medium } = countSeverities(flags);
    if (level === 'stop' || level === 'caution') reason.push(compareReasons.inDocuments(high, medium));
  }

  return {
    level,
    reason: reason.join(' '),
    // Everything on the page that carries a severity label.
    counts: countSeverities([...mismatches, ...flags]),
    ...(level === 'unreadable' ? compareUnreadable : levels[level]),
  };
}
