import { z } from 'zod';
import { rulesConfig, type RulesConfig } from '../rules/config.js';
import type { SaleFields } from './sale.js';
import type { TenancyFields } from './tenancy.js';
import type { TextField } from './fields.js';

/**
 * The API contract (PRD main section 7). The frontend validates against these shapes,
 * so any change here is a joint decision with the frontend developer.
 */

const Confidence = z.number().min(0).max(1);
export const FieldValue = z.object({ value: z.string().nullable(), confidence: Confidence });

export const TenancyResponseFields = z.object({
  landlord: FieldValue,
  tenant: FieldValue,
  property: FieldValue,
  rentAmount: FieldValue,
  rentFrequency: FieldValue,
  startDate: FieldValue,
  duration: FieldValue,
  noticePeriod: FieldValue,
  rentReviewClause: FieldValue,
  depositClause: FieldValue,
  repairsClause: FieldValue,
  documentDate: FieldValue,
  witnessName: FieldValue,
  signatures: z.object({ landlord: z.boolean(), tenant: z.boolean(), witness: z.boolean() }),
});

export const SaleResponseFields = z.object({
  docKind: z.object({ value: z.enum(['receipt', 'deed']).nullable(), confidence: Confidence }),
  seller: FieldValue,
  buyer: FieldValue,
  sellerCapacity: FieldValue,
  authorityReference: FieldValue,
  property: FieldValue,
  plotSize: FieldValue,
  boundaryDescription: FieldValue,
  price: FieldValue,
  amountPaid: FieldValue,
  paymentTerms: FieldValue,
  titleReference: FieldValue,
  governorConsentMentioned: z.boolean(),
  documentDate: FieldValue,
  witnessName: FieldValue,
  signatures: z.object({ seller: z.boolean(), buyer: z.boolean(), witness: z.boolean() }),
});

export const Severity = z.enum(['high', 'medium', 'low']);

export const ResponseFlag = z.object({
  id: z.string(),
  severity: Severity,
  title: z.string(),
  explanation: z.string(),
  quote: z.string().nullable(),
  missing: z.boolean(),
});

export const ChecklistItem = z.object({ id: z.string().regex(/^C-\d+$/), text: z.string() });

const Lang = z.enum(['en', 'pcm']);
const ReadQualityOk = z.enum(['good', 'poor']);

/** Key order follows the section 7 example: requestId, docType, lang, readQuality, fields, summary, flags, checklist, disclaimer. */
const analyzeShape = <D extends 'tenancy' | 'sale', F extends z.ZodType>(docType: D, fields: F) =>
  z.object({
    requestId: z.string().min(1),
    docType: z.literal(docType),
    lang: Lang,
    readQuality: ReadQualityOk,
    fields,
    summary: z.string(),
    flags: z.array(ResponseFlag),
    checklist: z.array(ChecklistItem),
    disclaimer: z.string(),
  });

export const AnalyzeResponse = z.union([
  analyzeShape('tenancy', TenancyResponseFields),
  analyzeShape('sale', SaleResponseFields),
]);

export const ExplainResponse = z.object({
  requestId: z.string().min(1),
  lang: Lang,
  summary: z.string(),
  flags: z.array(ResponseFlag),
  checklist: z.array(ChecklistItem),
});

export const ErrorResponse = z.object({
  error: z.object({ code: z.string(), message: z.string(), retryable: z.boolean() }),
  requestId: z.string().optional(),
});

export type TenancyResponseFields = z.infer<typeof TenancyResponseFields>;
export type SaleResponseFields = z.infer<typeof SaleResponseFields>;
export type ResponseFlag = z.infer<typeof ResponseFlag>;
export type ChecklistItem = z.infer<typeof ChecklistItem>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponse>;
export type ExplainResponse = z.infer<typeof ExplainResponse>;

export const DISCLAIMER = 'This is information to help you ask better questions, not legal advice.';

// ---- Mapping from extraction output to contract fields ----

const round2 = (n: number) => Math.round(n * 100) / 100;

/** A value below minConfidence is reported as null ("Not found in document"), the same way the rules treat it. */
function toFieldValue(field: TextField, cfg: RulesConfig): z.infer<typeof FieldValue> {
  const value = field.value?.trim() ? field.value.trim() : null;
  const usable = value !== null && field.confidence >= cfg.minConfidence;
  return { value: usable ? value : null, confidence: round2(field.confidence) };
}

const signed = (s: { present: boolean; confidence: number }, cfg: RulesConfig) =>
  s.present && s.confidence >= cfg.minConfidence;

export function toTenancyResponseFields(f: TenancyFields, cfg: RulesConfig = rulesConfig): TenancyResponseFields {
  const v = (field: TextField) => toFieldValue(field, cfg);
  return {
    landlord: v(f.landlord),
    tenant: v(f.tenant),
    property: v(f.property),
    rentAmount: v(f.rentAmount),
    rentFrequency: v(f.rentFrequency),
    startDate: v(f.startDate),
    duration: v(f.duration),
    noticePeriod: v(f.noticePeriod),
    rentReviewClause: v(f.rentReviewClause),
    depositClause: v(f.depositClause),
    repairsClause: v(f.repairsClause),
    documentDate: v(f.documentDate),
    witnessName: v(f.witnessName),
    signatures: {
      landlord: signed(f.signatures.landlord, cfg),
      tenant: signed(f.signatures.tenant, cfg),
      witness: signed(f.signatures.witness, cfg),
    },
  };
}

export function toSaleResponseFields(f: SaleFields, cfg: RulesConfig = rulesConfig): SaleResponseFields {
  const v = (field: TextField) => toFieldValue(field, cfg);
  const docKindUsable = f.docKind.value !== null && f.docKind.confidence >= cfg.minConfidence;
  return {
    docKind: { value: docKindUsable ? f.docKind.value : null, confidence: round2(f.docKind.confidence) },
    seller: v(f.seller),
    buyer: v(f.buyer),
    sellerCapacity: v(f.sellerCapacity),
    authorityReference: v(f.authorityReference),
    property: v(f.property),
    plotSize: v(f.plotSize),
    boundaryDescription: v(f.boundaryDescription),
    price: v(f.price),
    amountPaid: v(f.amountPaid),
    paymentTerms: v(f.paymentTerms),
    titleReference: v(f.titleReference),
    governorConsentMentioned: f.governorConsentMentioned,
    documentDate: v(f.documentDate),
    witnessName: v(f.witnessName),
    signatures: {
      seller: signed(f.signatures.seller, cfg),
      buyer: signed(f.signatures.buyer, cfg),
      witness: signed(f.signatures.witness, cfg),
    },
  };
}
