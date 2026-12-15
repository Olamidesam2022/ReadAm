import { describe, expect, it } from 'vitest';
import { parseNoticeDays } from '../src/rules/noticeParser.js';

describe('parseNoticeDays', () => {
  it.each([
    ["three (3) months' notice", 90],
    ['one month', 30],
    ['a month', 30],
    ['1 calendar month', 30],
    ['30 days', 30],
    ['7-day notice', 7],
    ['two weeks', 14],
    ['a fortnight', 14],
    ['one quarter', 91],
    ['six months notice', 180],
    ['Tenant gives 1 month, landlord gives 3 months', 30],
    ['ONE (1) MONTH', 30],
  ])('%s -> %i days', (text, days) => {
    expect(parseNoticeDays(text)).toBe(days);
  });

  it.each([null, '', 'reasonable notice', 'notice in writing'])('returns null for %s', (text) => {
    expect(parseNoticeDays(text)).toBeNull();
  });
});
