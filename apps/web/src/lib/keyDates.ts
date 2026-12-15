import type { KeyDate, KeyDateType } from '../api/schemas';

export type KeyDateStatus = 'upcoming' | 'dueSoon' | 'overdue' | 'past' | 'unclear';

export const DUE_SOON_DAYS = 30;

/** A calendar day with no time or time zone, so dates never shift by a day. */
export interface CalendarDay {
  year: number;
  month: number; // 1 to 12
  day: number;
}

export interface KeyDateView {
  item: KeyDate;
  day: CalendarDay | null;
  daysAway: number | null;
  status: KeyDateStatus;
}

const DAY_MS = 86_400_000;

function dayNumber(d: CalendarDay): number {
  return Date.UTC(d.year, d.month - 1, d.day) / DAY_MS;
}

export function addDays(d: CalendarDay, days: number): CalendarDay {
  const date = new Date((dayNumber(d) + days) * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Returns null for anything that is not a real calendar date, such as 2027-02-31. */
export function parseDay(value: string | null): CalendarDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const parsed = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return toIso(addDays(parsed, 0)) === value ? parsed : null;
}

export function localToday(now: Date = new Date()): CalendarDay {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function toIso(d: CalendarDay): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "14 Mar 2027". Month names are the same in English and Pidgin. */
export function formatDay(d: CalendarDay): string {
  return `${d.day} ${MONTHS[d.month - 1]} ${d.year}`;
}

// A document date in the past is normal, not something the reader has missed.
const NEVER_OVERDUE: ReadonlySet<KeyDateType> = new Set<KeyDateType>(['document_date', 'other']);

function statusFor(type: KeyDateType, daysAway: number): KeyDateStatus {
  if (daysAway < 0) return NEVER_OVERDUE.has(type) ? 'past' : 'overdue';
  return daysAway <= DUE_SOON_DAYS ? 'dueSoon' : 'upcoming';
}

/** Oldest first; dates we could not work out go last, in the order they came. */
export function viewKeyDates(items: readonly KeyDate[], today: CalendarDay = localToday()): KeyDateView[] {
  return items
    .map((item): KeyDateView => {
      const day = parseDay(item.date);
      if (!day) return { item, day: null, daysAway: null, status: 'unclear' };
      const daysAway = dayNumber(day) - dayNumber(today);
      return { item, day, daysAway, status: statusFor(item.type, daysAway) };
    })
    .sort((a, b) => (a.daysAway ?? Number.MAX_SAFE_INTEGER) - (b.daysAway ?? Number.MAX_SAFE_INTEGER));
}
