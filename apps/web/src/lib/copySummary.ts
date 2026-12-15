import type { AnalyzeResponse, Fields } from '../api/schemas';
import type { Strings } from './i18n';
import { describeRisk } from './risk';
import { sortFlags, summaryFieldKeys, type SummaryFieldKey } from './results';

export function fieldLabel(key: SummaryFieldKey, docType: AnalyzeResponse['docType'], t: Strings): string {
  if (key === 'amount') return docType === 'tenancy' ? t.fieldLabels.amountTenancy : t.fieldLabels.amountSale;
  return t.fieldLabels[key];
}

export function signaturesText(result: { docType: AnalyzeResponse['docType']; fields: Fields }, t: Strings): string {
  const roles = t.signatureRoles[result.docType];
  const state = (v: boolean | null) =>
    v === true ? t.signatureState.yes : v === false ? t.signatureState.no : t.signatureState.unknown;
  const s = result.fields.signatures;
  return `${roles.firstParty}: ${state(s.firstParty)} · ${roles.secondParty}: ${state(s.secondParty)} · ${roles.witness}: ${state(s.witness)}`;
}

export function buildSummaryText(result: AnalyzeResponse, t: Strings): string {
  const risk = describeRisk(result, t);
  const lines: string[] = [`${risk.title}: ${risk.reason} ${risk.next}`, ''];
  lines.push(`${t.copy.heading}: ${t.docTypes[result.docType].title}`);
  lines.push('');
  lines.push(t.summaryTitle.toUpperCase());
  lines.push(result.summary);
  lines.push('');
  lines.push(t.copy.details.toUpperCase());
  for (const key of summaryFieldKeys(result.docType)) {
    lines.push(`${fieldLabel(key, result.docType, t)}: ${result.fields[key].value ?? t.notFoundInDocument}`);
  }
  lines.push(`${t.fieldLabels.signatures}: ${signaturesText(result, t)}`);
  lines.push('');

  lines.push(t.flagsTitle.toUpperCase());
  const flags = sortFlags(result.flags);
  if (flags.length === 0) lines.push(t.noFlags);
  flags.forEach((flag, i) => {
    lines.push(`${i + 1}. [${t.severity[flag.severity]}] ${flag.title}`);
    if (flag.explanation) lines.push(`   ${flag.explanation}`);
    const quote = flag.missing || flag.quote === null ? t.quoteMissing : `"${flag.quote}"`;
    lines.push(`   ${t.copy.quote}: ${quote}`);
  });
  lines.push('');

  lines.push(t.checklistTitle.toUpperCase());
  if (result.checklist.length === 0) lines.push(t.noChecklist);
  for (const item of result.checklist) lines.push(`[ ] ${item.text}`);
  lines.push('');
  lines.push(t.disclaimer);
  return lines.join('\n');
}
