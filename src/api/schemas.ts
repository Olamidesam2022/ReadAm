import { z } from 'zod';

export const LangSchema = z.enum(['en', 'pcm']);
export const DocTypeSchema = z.enum(['tenancy', 'sale']);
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

export const AnalyzeResponseSchema = z.object({
  requestId: z.string().min(1),
  docType: DocTypeSchema,
  lang: LangSchema,
  readQuality: ReadQualitySchema,
  fields: FieldsSchema,
  summary: z.string(),
  flags: z.array(FlagSchema),
  checklist: z.array(ChecklistItemSchema),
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
export type ErrorBody = z.infer<typeof ErrorBodySchema>;
