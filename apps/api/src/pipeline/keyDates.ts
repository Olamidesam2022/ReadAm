import type { KeyDate } from '../schemas/contract.js';
import type { ExtractedKeyDate, KeyDateType } from '../schemas/keyDates.js';

/**
 * Turns the key dates the extraction model read into the response shape: server-made ids,
 * a date only when it is a real calendar date, and nothing the reader could not act on.
 */

export const MAX_KEY_DATES = 10;

const DEFAULT_LABELS: Record<KeyDateType, string> = {
  rent_due: 'Rent due',
  tenancy_end: 'Tenancy ends',
  notice_deadline: 'Last day to give notice',
  payment_due: 'Payment due',
  document_date: 'Date of the document',
  other: 'Date in the document',
};

/** "YYYY-MM-DD" for a real date between 1900 and 2199, else null. "2027-02-30" is null. */
export function checkIsoDate(value: string | null | undefined): string | null {
  const m = value?.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || y > 2199) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? m[0] : null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** undefined in, undefined out: the model did not report dates, so the card stays hidden. */
export function toKeyDates(extracted: readonly ExtractedKeyDate[] | undefined): KeyDate[] | undefined {
  if (extracted === undefined) return undefined;
  const out: KeyDate[] = [];
  for (const k of extracted) {
    const date = checkIsoDate(k.date);
    const rawText = k.rawText.trim();
    if (!date && !rawText) continue; // nothing to show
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
