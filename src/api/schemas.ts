import { z } from 'zod';

export const LangSchema = z.enum(['en', 'pcm']);
export const DocTypeSchema = z.enum(['tenancy', 'sale', 'survey_plan', 'authority_letter']);
export const SeveritySchema = z.enum(['high', 'medium', 'low']);
export const ReadQualitySchema = z.enum(['good', 'fair', 'poor']);

export const FieldSchema = z.object({
  value: z.string().nullable(),
  confidence: z.number().min(0).max(1),
});

export const SignaturesSchema = z.object({
  firstParty: z.boolean().nullable(), // landlord or seller
  secondParty: z.boolean().nullable(), // tenant or buyer
  witness: z.boolean().nullable(),
});

export const FieldsSchema = z.object({
  parties: FieldSchema,
  property: FieldSchema,
  amount: FieldSchema,
  duration: FieldSchema,
  keyDates: FieldSchema,
  signatures: SignaturesSchema,
});

export const FlagSchema = z.object({
  id: z.string().min(1),
  severity: SeveritySchema,
  title: z.string().min(1),
  explanation: z.string(),
  quote: z.string().nullable(),
  missing: z.boolean(),
  /** Proposed contract addition (optional): longer "Why this matters" text. */
  whyItMatters: z.string().optional(),
});

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const KeyDateTypeSchema = z.enum(['rent_due', 'tenancy_end', 'notice_deadline', 'payment_due', 'document_date', 'other']);

export const KeyDateSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: KeyDateTypeSchema,
  /** "YYYY-MM-DD", or null when the date could not be worked out. */
  date: z.string().nullable(),
  /** The words on the paper, shown when `date` is null. */
  rawText: z.string(),
  confidence: z.number().min(0).max(1),
});

export const AnalyzeResponseSchema = z.object({
  requestId: z.string().min(1),
  docType: DocTypeSchema,
  lang: LangSchema,
  readQuality: ReadQualitySchema,
  fields: FieldsSchema,
  summary: z.string(),
  flags: z.array(FlagSchema),
  checklist: z.array(ChecklistItemSchema),
  /** Absent: the "Key dates" card is hidden. Empty: the card says no dates were found. */
  keyDates: z.array(KeyDateSchema).optional(),
  disclaimer: z.string(),
});

export const ExplainFlagSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  explanation: z.string(),
  whyItMatters: z.string().optional(),
});

export const ExplainResponseSchema = z.object({
  summary: z.string(),
  flags: z.array(ExplainFlagSchema),
  checklist: z.array(ChecklistItemSchema),
  /** Translated labels for the key dates, when the result had any. */
  keyDates: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).optional(),
  /** Translated text for comparisons, when requestId came from /api/compare. */
  comparisons: z.array(z.object({ id: z.string().min(1), title: z.string().min(1), explanation: z.string() })).optional(),
});

export const MessageRecipientSchema = z.enum(['landlord', 'seller', 'agent', 'other']);
export const MessageChannelSchema = z.enum(['whatsapp', 'sms', 'email']);
export const MessageToneSchema = z.enum(['polite', 'firm']);

export const MessageResponseSchema = z.object({
  subject: z.string().nullable(),
  body: z.string().min(1),
});

export const CompareDocumentSchema = z.object({
  /** Position of the file in the request, from 0. */
  index: z.number().int().min(0),
  docType: DocTypeSchema,
  readQuality: ReadQualitySchema,
  error: z.object({ code: z.string(), message: z.string() }).nullable(),
  /** null when the document could not be read. */
  fields: FieldsSchema.nullable(),
  flags: z.array(FlagSchema),
});

export const ComparisonStatusSchema = z.enum(['mismatch', 'match', 'unverifiable']);

export const ComparisonSchema = z.object({
  id: z.string().min(1),
  field: z.string(),
  severity: SeveritySchema,
  status: ComparisonStatusSchema,
  title: z.string().min(1),
  explanation: z.string(),
  values: z.array(z.object({ docIndex: z.number().int().min(0), value: z.string().nullable(), quote: z.string().nullable() })),
});

export const CompareResponseSchema = z.object({
  requestId: z.string().min(1),
  lang: LangSchema,
  documents: z.array(CompareDocumentSchema).min(1),
  comparisons: z.array(ComparisonSchema),
  summary: z.string(),
  checklist: z.array(ChecklistItemSchema),
  disclaimer: z.string(),
});

export const ErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
  }),
});

export type Lang = z.infer<typeof LangSchema>;
export type DocType = z.infer<typeof DocTypeSchema>;
export type Severity = z.infer<typeof SeveritySchema>;
export type ReadQuality = z.infer<typeof ReadQualitySchema>;
export type Field = z.infer<typeof FieldSchema>;
export type Fields = z.infer<typeof FieldsSchema>;
export type Signatures = z.infer<typeof SignaturesSchema>;
export type Flag = z.infer<typeof FlagSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
export type ExplainResponse = z.infer<typeof ExplainResponseSchema>;
export type KeyDate = z.infer<typeof KeyDateSchema>;
export type KeyDateType = z.infer<typeof KeyDateTypeSchema>;
export type MessageRecipient = z.infer<typeof MessageRecipientSchema>;
export type MessageChannel = z.infer<typeof MessageChannelSchema>;
export type MessageTone = z.infer<typeof MessageToneSchema>;
export type MessageResponse = z.infer<typeof MessageResponseSchema>;
export type CompareDocument = z.infer<typeof CompareDocumentSchema>;
export type Comparison = z.infer<typeof ComparisonSchema>;
export type CompareResponse = z.infer<typeof CompareResponseSchema>;
export type ErrorBody = z.infer<typeof ErrorBodySchema>;
