import type { KeyDate } from '../schemas/contract.js';
import type { ExtractedKeyDate, KeyDateType } from '../schemas/keyDates.js';

export const MAX_KEY_DATES = 10;

const DEFAULT_LABELS: Record<KeyDateType, string> = {
  rent_due: 'Rent due',
  tenancy_end: 'Tenancy ends',
  notice_deadline: 'Last day to give notice',
  payment_due: 'Payment due',
  document_date: 'Date of the document',
  other: 'Date in the document',
};

export function checkIsoDate(value: string | null | undefined): string | null {
  const m = value?.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2199) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? m[0] : null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function toKeyDates(extracted: readonly ExtractedKeyDate[] | undefined): KeyDate[] | undefined {
  if (extracted === undefined) return undefined;
  const out: KeyDate[] = [];
  for (const k of extracted) {
    const date = checkIsoDate(k.date);
    const rawText = k.rawText.trim();
    if (!date && !rawText) continue;
    out.push({
      id: `kd-${out.length + 1}`,
      label: k.label.trim().slice(0, 80) || DEFAULT_LABELS[k.type],
      type: k.type,
      date,
      rawText,
      confidence: round2(k.confidence),
    });
    if (out.length === MAX_KEY_DATES) break;
  }
  return out;
}
