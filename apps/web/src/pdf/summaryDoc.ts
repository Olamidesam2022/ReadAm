import type { AnalyzeResponse } from '../api/schemas';
import { fieldLabel, signaturesText } from '../lib/copySummary';
import type { Strings } from '../lib/i18n';
import { formatDay, localToday, toIso, viewKeyDates, type CalendarDay } from '../lib/keyDates';
import { sortFlags, summaryFieldKeys } from '../lib/results';
import { describeRisk } from '../lib/risk';

export const NOTES_MAX = 500;

/** Everything in the lawyer summary, already in words. The PDF and the printed page both use this. */
export interface SummaryDoc {
  title: string;
  meta: Array<{ label: string; value: string }>;
  /** The overall risk level, in a box at the top. */
  risk: { title: string; reason: string; next: string };
  summary: { heading: string; text: string };
  details: { heading: string; rows: Array<{ label: string; value: string }> };
  flags: { heading: string; empty: string; items: Array<{ severity: string; title: string; explanation: string; quoteLabel: string; quote: string }> };
  dates: { heading: string; note: string; rows: Array<{ label: string; value: string }> } | null;
  checklist: { heading: string; empty: string; items: string[] };
  notes: { heading: string; text: string } | null;
  footer: string;
  page: (n: number, total: number) => string;
}

export function summaryFileName(today: CalendarDay = localToday()): string {
  return `ReadAm-summary-${toIso(today)}.pdf`;
}

export function buildSummaryDoc(view: AnalyzeResponse, t: Strings, extra: { notes: string; name: string }): SummaryDoc {
  const name = extra.name.trim();
  const notes = extra.notes.trim().slice(0, NOTES_MAX);
  const today = localToday();
  const { title, reason, next } = describeRisk(view, t);
  const keyDates = view.keyDates && view.keyDates.length > 0 ? viewKeyDates(view.keyDates, today) : null;

  return {
    title: t.pdf.docTitle,
    meta: [
      { label: t.pdf.date, value: formatDay(today) },
      { label: t.pdf.documentType, value: t.docTypes[view.docType].title },
      ...(name ? [{ label: t.pdf.preparedFor, value: name }] : []),
    ],
    risk: { title, reason, next },
    summary: { heading: t.summaryTitle, text: view.summary },
    details: {
      heading: t.pdf.details,
      rows: [
        ...summaryFieldKeys(view.docType).map((key) => ({
          label: fieldLabel(key, view.docType, t),
          value: view.fields[key].value ?? t.quoteMissing,
        })),
        { label: t.fieldLabels.signatures, value: signaturesText(view, t) },
      ],
    },
    flags: {
      heading: t.flagsTitle,
      empty: t.noFlags,
      items: sortFlags(view.flags).map((flag) => ({
        severity: t.severity[flag.severity],
        title: flag.title,
        explanation: flag.explanation,
        quoteLabel: t.quoteLabel,
        quote: flag.missing || flag.quote === null ? t.quoteMissing : `“${flag.quote}”`,
      })),
    },
    dates: keyDates
      ? {
          heading: t.dates.title,
          note: t.dates.note,
          rows: keyDates.map(({ item, day, status }) => ({
            label: item.label,
            value: day ? formatDay(day) : `${t.dates.status[status]}${item.rawText ? `: “${item.rawText}”` : ''}`,
          })),
        }
      : null,
    checklist: { heading: t.checklistTitle, empty: t.noChecklist, items: view.checklist.map((item) => item.text) },
    notes: notes ? { heading: t.pdf.notes, text: notes } : null,
    footer: t.pdf.footer,
    page: t.pdf.page,
  };
}
