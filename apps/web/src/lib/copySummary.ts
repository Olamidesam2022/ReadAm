import type { AnalyzeResponse, TypedFields } from '../api/schemas';
import { readFieldRows, signatureRows, signatureText } from './fields';
import type { Strings } from './i18n';
import { describeRisk } from './risk';
import { sortFlags } from './results';

/** "Landlord: Signed · Tenant: Signed · Witness: No signature found". */
export function signaturesText(typed: TypedFields, t: Strings): string {
  return signatureRows(typed, t)
    .map((row) => `${row.label}: ${signatureText(row, t)}`)
    .join(' · ');
}

/** The details that were found, as label and value, with "Please double-check" where the reading was unsure. */
export function detailLines(typed: TypedFields, t: Strings): Array<{ label: string; value: string }> {
  const { rows } = readFieldRows(typed, t);
  return [
    ...rows.map((row) => ({ label: row.label, value: row.unsure ? `${row.value} (${t.read.doubleCheck})` : row.value })),
    { label: t.read.signaturesTitle, value: signaturesText(typed, t) },
  ];
}

export function buildSummaryText(result: AnalyzeResponse, t: Strings): string {
  const risk = describeRisk(result, t);
  const lines: string[] = [`${risk.title}: ${risk.reason} ${risk.next}`, ''];
  lines.push(`${t.copy.heading}: ${t.docTypes[result.docType].title}`);
  lines.push('');
  lines.push(t.summaryTitle.toUpperCase());
  lines.push(result.summary);
  lines.push('');
  lines.push(t.read.title.toUpperCase());
  for (const { label, value } of detailLines(result, t)) lines.push(`${label}: ${value}`);
  lines.push('');

  lines.push(t.flagsTitle.toUpperCase());
  const flags = sortFlags(result.flags);
  if (flags.length === 0) lines.push(t.noFlags);
  flags.forEach((flag, i) => {
    lines.push(`${i + 1}. [${t.severity[flag.severity]}] ${flag.title}`);
    if (flag.explanation) lines.push(`   ${flag.explanation}`);
    const quote = flag.quote === null ? t.quoteMissing : `"${flag.quote}"`;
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
