import { jsPDF } from 'jspdf';
import regularUrl from '../assets/fonts/Inter-Regular.subset.ttf?url';
import semiBoldUrl from '../assets/fonts/Inter-SemiBold.subset.ttf?url';
import type { SummaryDoc } from './summaryDoc';

// All sizes are in millimetres on A4, except font sizes, which are in points.
const PAGE = { width: 210, height: 297 };
const MARGIN = { left: 18, right: 18, top: 18, bottom: 24 };
const WIDTH = PAGE.width - MARGIN.left - MARGIN.right;
const BOTTOM = PAGE.height - MARGIN.bottom;
const PT_TO_MM = 25.4 / 72;
const LINE = 1.45;

const INK = 20;
const SOFT = 80; // still dark enough to read on a black-and-white printer
const RULE = 150;

type Weight = 'normal' | 'bold';

// The PDF fonts built into every reader have no naira sign and no letters like ẹ, ọ and ṣ.
let fonts: Promise<[string, string]> | null = null;

async function fetchBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function loadFonts(): Promise<[string, string]> {
  if (!fonts) {
    fonts = Promise.all([fetchBase64(regularUrl), fetchBase64(semiBoldUrl)]);
    fonts.catch(() => {
      fonts = null;
    });
  }
  return fonts;
}

/** Writes down the page and starts a new one when it runs out of room. */
class Writer {
  y = MARGIN.top;

  constructor(readonly doc: jsPDF) {}

  style(size: number, weight: Weight = 'normal', grey = INK) {
    this.doc.setFont('Inter', weight);
    this.doc.setFontSize(size);
    this.doc.setTextColor(grey);
  }

  lines(text: string, width: number, size: number, weight: Weight = 'normal'): string[] {
    this.style(size, weight);
    return this.doc.splitTextToSize(text.normalize('NFC'), width) as string[];
  }

  lineHeight(size: number): number {
    return size * PT_TO_MM * LINE;
  }

  /** Moves to a new page unless `height` fits. Blocks taller than a page simply flow. */
  ensure(height: number) {
    if (this.y + height > BOTTOM && this.y > MARGIN.top) this.newPage();
  }

  newPage() {
    this.doc.addPage();
    this.y = MARGIN.top;
  }

  write(lines: string[], x: number, size: number, weight: Weight = 'normal', grey = INK) {
    const height = this.lineHeight(size);
    for (const line of lines) {
      if (this.y + height > BOTTOM) this.newPage();
      this.style(size, weight, grey);
      this.doc.text(line, x, this.y, { baseline: 'top' });
      this.y += height;
    }
  }

  rule() {
    this.doc.setDrawColor(RULE);
    this.doc.setLineWidth(0.2);
    this.doc.line(MARGIN.left, this.y, PAGE.width - MARGIN.right, this.y);
  }

  /** `keep` is how much of what follows must stay on the same page as the heading. */
  heading(text: string, keep = 18) {
    this.y += 5;
    const lines = this.lines(text, WIDTH, 13, 'bold');
    this.ensure(lines.length * this.lineHeight(13) + keep);
    this.write(lines, MARGIN.left, 13, 'bold');
    this.y += 1.5;
  }

  paragraph(text: string, size = 10, weight: Weight = 'normal', grey = INK) {
    this.write(this.lines(text, WIDTH, size, weight), MARGIN.left, size, weight, grey);
  }

  table(rows: Array<{ label: string; value: string }>) {
    const labelWidth = 48;
    const gap = 4;
    this.rule();
    for (const row of rows) {
      const label = this.lines(row.label, labelWidth, 10, 'bold');
      const value = this.lines(row.value, WIDTH - labelWidth - gap, 10);
      const height = Math.max(label.length, value.length) * this.lineHeight(10) + 3;
      if (this.y + height > BOTTOM) {
        this.newPage();
        this.rule();
      }
      const top = this.y + 1.8;
      this.y = top;
      this.write(label, MARGIN.left, 10, 'bold');
      this.y = top;
      this.write(value, MARGIN.left + labelWidth + gap, 10);
      this.y = top + height - 1.8;
      this.rule();
    }
  }
}

/** A box with a dark edge, so the level stands out without any colour. */
function writeRisk(w: Writer, risk: SummaryDoc['risk']) {
  const pad = 4;
  const x = MARGIN.left + pad;
  const width = WIDTH - pad * 2;
  const title = w.lines(risk.title, width, 13, 'bold');
  const reason = w.lines(risk.reason, width, 10);
  const next = w.lines(risk.next, width, 10, 'bold');
  const height = title.length * w.lineHeight(13) + (reason.length + next.length) * w.lineHeight(10) + pad * 2 - 1;
  w.y += 3;
  w.doc.setDrawColor(INK);
  w.doc.setLineWidth(0.5);
  w.doc.rect(MARGIN.left, w.y, WIDTH, height);
  const bottom = w.y + height;
  w.y += pad;
  w.write(title, x, 13, 'bold');
  w.write(reason, x, 10);
  w.write(next, x, 10, 'bold');
  w.y = bottom;
}

function writeFlags(w: Writer, flags: SummaryDoc['flags']) {
  w.heading(flags.heading, 30);
  if (flags.items.length === 0) {
    w.paragraph(flags.empty);
    return;
  }
  const indent = 5;
  flags.items.forEach((flag, index) => {
    const title = w.lines(`${index + 1}. ${flag.severity}: ${flag.title}`, WIDTH, 10.5, 'bold');
    const explanation = flag.explanation ? w.lines(flag.explanation, WIDTH - indent, 10) : [];
    const quote = w.lines(`${flag.quoteLabel}: ${flag.quote}`, WIDTH - indent, 9.5);
    const height =
      title.length * w.lineHeight(10.5) + explanation.length * w.lineHeight(10) + quote.length * w.lineHeight(9.5) + 2;
    w.ensure(height);
    w.write(title, MARGIN.left, 10.5, 'bold');
    w.write(explanation, MARGIN.left + indent, 10);
    w.y += 0.8;
    w.write(quote, MARGIN.left + indent, 9.5, 'normal', SOFT);
    w.y += 3.2;
  });
}

function writeChecklist(w: Writer, checklist: SummaryDoc['checklist']) {
  w.heading(checklist.heading);
  if (checklist.items.length === 0) {
    w.paragraph(checklist.empty);
    return;
  }
  const box = 3.6;
  const indent = 7;
  for (const item of checklist.items) {
    const lines = w.lines(item, WIDTH - indent, 10);
    w.ensure(lines.length * w.lineHeight(10));
    w.doc.setDrawColor(INK);
    w.doc.setLineWidth(0.3);
    w.doc.rect(MARGIN.left, w.y + 0.2, box, box);
    w.write(lines, MARGIN.left + indent, 10);
    w.y += 1.8;
  }
}

function writeFooters(w: Writer, doc: SummaryDoc) {
  const total = w.doc.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    w.doc.setPage(page);
    w.y = PAGE.height - MARGIN.bottom + 6;
    w.rule();
    const label = doc.page(page, total);
    const footer = w.lines(doc.footer, WIDTH - 30, 8);
    w.style(8, 'normal', SOFT);
    footer.forEach((line, i) => w.doc.text(line, MARGIN.left, w.y + 2 + i * w.lineHeight(8), { baseline: 'top' }));
    w.doc.text(label, PAGE.width - MARGIN.right, w.y + 2, { baseline: 'top', align: 'right' });
  }
}

export async function buildPdf(content: SummaryDoc): Promise<Blob> {
  const [regular, semiBold] = await loadFonts();
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.addFileToVFS('Inter-Regular.ttf', regular);
  pdf.addFont('Inter-Regular.ttf', 'Inter', 'normal');
  pdf.addFileToVFS('Inter-SemiBold.ttf', semiBold);
  pdf.addFont('Inter-SemiBold.ttf', 'Inter', 'bold');
  // No names in the file's properties either.
  pdf.setProperties({ title: `ReadAm: ${content.title}`, creator: 'ReadAm' });

  const w = new Writer(pdf);
  w.paragraph('ReadAm', 12, 'bold', SOFT);
  w.paragraph(content.title, 20, 'bold');
  w.y += 1;
  for (const { label, value } of content.meta) w.paragraph(`${label}: ${value}`, 10);
  writeRisk(w, content.risk);

  w.heading(content.summary.heading);
  w.paragraph(content.summary.text);
  w.heading(content.details.heading, 30);
  w.table(content.details.rows);
  writeFlags(w, content.flags);
  if (content.dates) {
    w.heading(content.dates.heading, 24);
    w.table(content.dates.rows);
    w.y += 1.5;
    w.paragraph(content.dates.note, 9, 'normal', SOFT);
  }
  writeChecklist(w, content.checklist);
  if (content.notes) {
    w.heading(content.notes.heading);
    w.paragraph(content.notes.text);
  }
  writeFooters(w, content);
  return pdf.output('blob');
}
