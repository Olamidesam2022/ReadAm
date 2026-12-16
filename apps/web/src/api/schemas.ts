import { z } from 'zod';

export const LangSchema = z.enum(['en', 'pcm']);
export const DocTypeSchema = z.enum(['tenancy', 'sale', 'survey_plan', 'authority_letter']);
export const SeveritySchema = z.enum(['high', 'medium', 'low']);
export const ReadQualitySchema = z.enum(['good', 'poor']);

export type Lang = z.infer<typeof LangSchema>;
export type DocType = z.infer<typeof DocTypeSchema>;
export type Severity = z.infer<typeof SeveritySchema>;
export type ReadQuality = z.infer<typeof ReadQualitySchema>;

export type AnalyzeDocType = Extract<DocType, 'tenancy' | 'sale'>;

function lenientArray<T extends z.ZodTypeAny>(item: T) {
  return z.array(z.unknown()).transform((values) =>
    values.flatMap((value): Array<z.output<T>> => {
      const parsed = item.safeParse(value);
      if (parsed.success) return [parsed.data as z.output<T>];
      if (import.meta.env.DEV) console.warn('[ReadAm] Dropped an item that does not match the contract', value, parsed.error.issues);
      return [];
    }),
  );
}

export function titleFromFlagId(id: string): string {
  const base = id.slice(id.lastIndexOf(':') + 1).replace(/^[A-Za-z]{1,3}-(?=.)/, '');
  const words = base.replace(/[-_]+/g, ' ').trim().toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : id;
}

const LenientSeverity = z
  .preprocess((value) => (typeof value === 'string' ? value.trim().toLowerCase() : value), SeveritySchema)
  .catch('medium');

const OptionalText = z.string().optional().catch(undefined);

const Confidence = z.number().min(0).max(1).catch(0);

export const FieldValueSchema = z
  .object({ value: z.string().nullable().catch(null), confidence: Confidence })
  .transform(({ value, confidence }) => ({ value: value?.trim() ? value.trim() : null, confidence }))
  .catch({ value: null, confidence: 0 });

const Signed = z.boolean().nullable().catch(null);
const FV = FieldValueSchema;

export const TenancyFieldsSchema = z.object({
  landlord: FV,
  tenant: FV,
  property: FV,
  rentAmount: FV,
  rentFrequency: FV,
  startDate: FV,
  duration: FV,
  noticePeriod: FV,
  rentReviewClause: FV,
  depositClause: FV,
  repairsClause: FV,
  documentDate: FV,
  witnessName: FV,
  signatures: z
    .object({ landlord: Signed, tenant: Signed, witness: Signed })
    .catch({ landlord: null, tenant: null, witness: null }),
});

export const SaleFieldsSchema = z.object({
  docKind: z
    .object({ value: z.enum(['receipt', 'deed']).nullable().catch(null), confidence: Confidence })
    .catch({ value: null, confidence: 0 }),
  seller: FV,
  buyer: FV,
  sellerCapacity: FV,
  authorityReference: FV,
  property: FV,
  plotSize: FV,
  boundaryDescription: FV,
  price: FV,
  amountPaid: FV,
  paymentTerms: FV,
  titleReference: FV,
  governorConsentMentioned: z.boolean().nullable().catch(null),
  documentDate: FV,
  witnessName: FV,
  signatures: z.object({ seller: Signed, buyer: Signed, witness: Signed }).catch({ seller: null, buyer: null, witness: null }),
});

export const SurveyPlanFieldsSchema = z.object({
  ownerName: FV,
  location: FV,
  plotSize: FV,
  planNumber: FV,
  surveyorName: FV,
  surveyDate: FV,
  beaconNumbers: FV,
  coordinates: FV,
  lodgementStamp: FV,
  signatures: z.object({ surveyor: Signed }).catch({ surveyor: null }),
});

export const AuthorityLetterFieldsSchema = z.object({
  grantor: FV,
  attorney: FV,
  property: FV,
  powers: FV,
  documentDate: FV,
  expiry: FV,
  witnessName: FV,
  signatures: z
    .object({ grantor: Signed, attorney: Signed, witness: Signed })
    .catch({ grantor: null, attorney: null, witness: null }),
});

export type FieldValue = z.infer<typeof FieldValueSchema>;
export type TenancyFields = z.infer<typeof TenancyFieldsSchema>;
export type SaleFields = z.infer<typeof SaleFieldsSchema>;
export type SurveyPlanFields = z.infer<typeof SurveyPlanFieldsSchema>;
export type AuthorityLetterFields = z.infer<typeof AuthorityLetterFieldsSchema>;

export type TypedFields =
  | { docType: 'tenancy'; fields: TenancyFields }
  | { docType: 'sale'; fields: SaleFields }
  | { docType: 'survey_plan'; fields: SurveyPlanFields }
  | { docType: 'authority_letter'; fields: AuthorityLetterFields };

export const FlagSchema = z
  .object({
    id: z.string().min(1),
    severity: LenientSeverity,
    title: z.string().catch(''),
    explanation: z.string().catch(''),
    quote: z.string().nullable().optional().catch(null),
    missing: z.boolean().optional().catch(undefined),
    whyItMatters: OptionalText,
  })
  .transform(({ id, severity, title, explanation, quote, missing, whyItMatters }) => {
    const text = quote?.trim() ? quote.trim() : null;
    const isMissing = missing === true || text === null;
    return {
      id,
      severity,
      title: title.trim() || titleFromFlagId(id),
      explanation: explanation.trim(),
      quote: isMissing ? null : text,
      missing: isMissing,
      ...(whyItMatters?.trim() ? { whyItMatters: whyItMatters.trim() } : {}),
    };
  });

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
});

export const KeyDateTypeSchema = z.enum(['rent_due', 'tenancy_end', 'notice_deadline', 'payment_due', 'document_date', 'other']);

export const KeyDateSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: KeyDateTypeSchema.catch('other'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .catch(null),
  rawText: z.string().catch(''),
  confidence: Confidence,
});

export type Flag = z.infer<typeof FlagSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type KeyDate = z.infer<typeof KeyDateSchema>;
export type KeyDateType = z.infer<typeof KeyDateTypeSchema>;

export const DEFAULT_DISCLAIMER = 'This is information to help you ask better questions, not legal advice.';

const analyzeCommon = {
  requestId: z.string().min(1),
  lang: LangSchema,
  readQuality: ReadQualitySchema.catch('poor'),
  summary: z.string().catch(''),
  flags: lenientArray(FlagSchema),
  checklist: lenientArray(ChecklistItemSchema),
  keyDates: lenientArray(KeyDateSchema).optional(),
  disclaimer: z.string().catch(DEFAULT_DISCLAIMER),
};

export const AnalyzeResponseSchema = z.discriminatedUnion('docType', [
  z.object({ ...analyzeCommon, docType: z.literal('tenancy'), fields: TenancyFieldsSchema }),
  z.object({ ...analyzeCommon, docType: z.literal('sale'), fields: SaleFieldsSchema }),
]);

export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const ExplainFlagSchema = z
  .object({ id: z.string().min(1), title: z.string().catch(''), explanation: z.string().catch(''), whyItMatters: OptionalText })
  .transform(({ id, title, explanation, whyItMatters }) => ({
    id,
    title: title.trim() || titleFromFlagId(id),
    explanation: explanation.trim(),
    ...(whyItMatters?.trim() ? { whyItMatters: whyItMatters.trim() } : {}),
  }));

const TextOnlySchema = z.object({ id: z.string().min(1), title: z.string().min(1), explanation: z.string().catch('') });

export const ExplainResponseSchema = z.object({
  summary: z.string().catch(''),
  flags: lenientArray(ExplainFlagSchema),
  checklist: lenientArray(ChecklistItemSchema),
  keyDates: lenientArray(z.object({ id: z.string().min(1), label: z.string().min(1) })).optional(),
  comparisons: lenientArray(TextOnlySchema).optional(),
});

export type ExplainResponse = z.infer<typeof ExplainResponseSchema>;

export const MessageRecipientSchema = z.enum(['landlord', 'seller', 'agent', 'other']);
export const MessageChannelSchema = z.enum(['whatsapp', 'sms', 'email']);
export const MessageToneSchema = z.enum(['polite', 'firm']);

export const MessageResponseSchema = z.object({
  subject: z.string().nullable(),
  body: z.string().min(1),
});

export type MessageRecipient = z.infer<typeof MessageRecipientSchema>;
export type MessageChannel = z.infer<typeof MessageChannelSchema>;
export type MessageTone = z.infer<typeof MessageToneSchema>;
export type MessageResponse = z.infer<typeof MessageResponseSchema>;

const compareCommon = {
  index: z.number().int().min(0),
  readQuality: ReadQualitySchema.catch('poor'),
  error: z.object({ code: z.string(), message: z.string().catch('') }).nullable().catch(null),
  flags: lenientArray(FlagSchema),
};

export const CompareDocumentSchema = z.discriminatedUnion('docType', [
  z.object({ ...compareCommon, docType: z.literal('tenancy'), fields: TenancyFieldsSchema.nullable() }),
  z.object({ ...compareCommon, docType: z.literal('sale'), fields: SaleFieldsSchema.nullable() }),
  z.object({ ...compareCommon, docType: z.literal('survey_plan'), fields: SurveyPlanFieldsSchema.nullable() }),
  z.object({ ...compareCommon, docType: z.literal('authority_letter'), fields: AuthorityLetterFieldsSchema.nullable() }),
]);

export const ComparisonStatusSchema = z.enum(['mismatch', 'match', 'unverifiable']);

export const ComparisonSchema = z.object({
  id: z.string().min(1),
  field: z.string().catch(''),
  severity: LenientSeverity,
  status: ComparisonStatusSchema.catch('unverifiable'),
  title: z.string().min(1),
  explanation: z.string().catch(''),
  values: lenientArray(
    z.object({ docIndex: z.number().int().min(0), value: z.string().nullable().catch(null), quote: z.string().nullable().catch(null) }),
  ),
});

export const CompareResponseSchema = z.object({
  requestId: z.string().min(1),
  lang: LangSchema,
  documents: z.array(CompareDocumentSchema).min(1),
  comparisons: lenientArray(ComparisonSchema),
  summary: z.string().catch(''),
  checklist: lenientArray(ChecklistItemSchema),
  disclaimer: z.string().catch(DEFAULT_DISCLAIMER),
});

export type CompareDocument = z.infer<typeof CompareDocumentSchema>;
export type Comparison = z.infer<typeof ComparisonSchema>;
export type CompareResponse = z.infer<typeof CompareResponseSchema>;

export function compareDocFields(doc: CompareDocument): TypedFields | null {
  switch (doc.docType) {
    case 'tenancy':
      return doc.fields ? { docType: doc.docType, fields: doc.fields } : null;
    case 'sale':
      return doc.fields ? { docType: doc.docType, fields: doc.fields } : null;
    case 'survey_plan':
      return doc.fields ? { docType: doc.docType, fields: doc.fields } : null;
    case 'authority_letter':
      return doc.fields ? { docType: doc.docType, fields: doc.fields } : null;
  }
}

export const ErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string().catch(''),
    retryable: z.boolean().catch(false),
  }),
  requestId: z.string().optional().catch(undefined),
});

export type ErrorBody = z.infer<typeof ErrorBodySchema>;
