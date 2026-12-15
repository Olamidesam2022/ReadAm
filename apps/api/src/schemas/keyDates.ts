import { z } from 'zod';

/**
 * Key dates the extraction model reads off a tenancy or sale document (/api/analyze `keyDates`).
 * The model gives an English label and the words on the paper; the server checks the date
 * and assigns ids. Labels are translated later, in the explain step.
 */
export const KeyDateType = z.enum(['rent_due', 'tenancy_end', 'notice_deadline', 'payment_due', 'document_date', 'other']);

export const ExtractedKeyDate = z.object({
  type: KeyDateType,
  label: z.string().describe('Short English label, under 8 words, for example "Tenancy ends" or "Balance due"'),
  date: z
    .string()
    .nullable()
    .describe('The date as YYYY-MM-DD, only when day, month and year are certain. Otherwise null.'),
  rawText: z.string().describe('The exact words in the document that give this date'),
  confidence: z.number().min(0).max(1),
});

/** Optional in the extraction: if the model leaves it out, the response leaves it out and the card is hidden. */
export const ExtractedKeyDates = z
  .array(ExtractedKeyDate)
  .optional()
  .describe('Dates the reader must act on or know about. An empty list if the document has none.');

export type KeyDateType = z.infer<typeof KeyDateType>;
export type ExtractedKeyDate = z.infer<typeof ExtractedKeyDate>;
