/**
 * Turns written notice periods into days: "one (1) month", "3 months' notice", "7-day", "a fortnight".
 * Returns the shortest period found, or null when nothing parses. Months count as 30 days.
 */

const WORD_NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, twenty: 20,
  'twenty-one': 21, thirty: 30, forty: 40, 'forty-five': 45, sixty: 60, ninety: 90, half: 0.5,
};

const UNIT_DAYS: Record<string, number> = { day: 1, week: 7, fortnight: 14, month: 30, quarter: 91, year: 365 };

const NUMBER = `(\\d+(?:\\.\\d+)?|${Object.keys(WORD_NUMBERS).sort((a, b) => b.length - a.length).join('|')})`;
const PATTERN = new RegExp(
  `\\b${NUMBER}\\s*(?:\\(\\s*\\d+\\s*\\)\\s*)?(?:-\\s*)?(?:a\\s+)?(?:calendar\\s+|clear\\s+|working\\s+|full\\s+)?(day|week|fortnight|month|quarter|year)s?\\b`,
  'gi',
);
const BARE_UNIT = /\b(?:a|one)?\s*(fortnight|quarter)\b/i;

export function parseNoticeDays(text: string | null | undefined): number | null {
  return parsePeriodDays(text, 'shortest');
}

/**
 * Every period in the text, in days. 'longest' is for rent paid in advance and tenancy terms
 * ("two (2) years rent in advance" -> 730), 'shortest' for notice periods.
 */
export function parsePeriodDays(text: string | null | undefined, pick: 'shortest' | 'longest'): number | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  const found: number[] = [];
  for (const match of lower.matchAll(PATTERN)) {
    const [, rawNumber, unit] = match;
    if (!rawNumber || !unit) continue;
    const n = /^\d/.test(rawNumber) ? Number(rawNumber) : WORD_NUMBERS[rawNumber];
    const days = UNIT_DAYS[unit];
    if (n === undefined || days === undefined || !Number.isFinite(n) || n <= 0) continue;
    found.push(Math.round(n * days));
  }
  if (found.length === 0) {
    const bare = BARE_UNIT.exec(lower);
    if (bare?.[1]) found.push(UNIT_DAYS[bare[1]] ?? 0);
  }
  const positive = found.filter((d) => d > 0);
  if (!positive.length) return null;
  return pick === 'shortest' ? Math.min(...positive) : Math.max(...positive);
}
