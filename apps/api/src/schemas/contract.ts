import { z } from 'zod';
import { rulesConfig, type RulesConfig } from '../rules/config.js';
import type { AuthorityLetterFields } from './authorityLetter.js';
import type { SaleFields } from './sale.js';
import type { SurveyPlanFields } from './surveyPlan.js';
import type { TenancyFields } from './tenancy.js';
import { CompareDocType, type TextField } from './fields.js';
import { KeyDateType } from './keyDates.js';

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
  // Added after the PRD contract (additive): rent paid upfront, kept apart from the tenancy duration, and more clauses.
  advancePayment: FieldValue,
  landlordNoticePeriod: FieldValue,
  tenantNoticePeriod: FieldValue,
  feesClause: FieldValue,
  paymentClause: FieldValue,
  entryClause: FieldValue,
  terminationClause: FieldValue,
  renewalClause: FieldValue,
  disputeClause: FieldValue,
  restrictionsClause: FieldValue,
  utilitiesClause: FieldValue,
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
  // Added after the PRD contract (additive).
  surveyPlanReference: FieldValue,
  otherCharges: FieldValue,
});

export const SurveyPlanResponseFields = z.object({
  ownerName: FieldValue,
  location: FieldValue,
  plotSize: FieldValue,
  planNumber: FieldValue,
  surveyorName: FieldValue,
  surveyDate: FieldValue,
  beaconNumbers: FieldValue,
  coordinates: FieldValue,
  lodgementStamp: FieldValue,
  signatures: z.object({ surveyor: z.boolean() }),
});

export const AuthorityLetterResponseFields = z.object({
  grantor: FieldValue,
  attorney: FieldValue,
  property: FieldValue,
  powers: FieldValue,
  documentDate: FieldValue,
  expiry: FieldValue,
  witnessName: FieldValue,
  signatures: z.object({ grantor: z.boolean(), attorney: z.boolean(), witness: z.boolean() }),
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

export const KeyDate = z.object({
  id: z.string().min(1),
  /** In the response language. */
  label: z.string().min(1),
  type: KeyDateType,
  /** "YYYY-MM-DD", or null when the date could not be worked out. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  /** The words on the paper, shown when date is null. */
  rawText: z.string(),
  confidence: Confidence,
});

/** A translated key-date label, as /api/explain returns it. */
export const KeyDateLabel = z.object({ id: z.string().min(1), label: z.string().min(1) });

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
    /** Absent: the frontend hides the Key dates card. Empty: "no dates found". */
    keyDates: z.array(KeyDate).optional(),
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
  /** Present when the analyze result had keyDates. */
  keyDates: z.array(KeyDateLabel).optional(),
});

// ---- /api/compare ----

export const ComparisonStatus = z.enum(['mismatch', 'match', 'unverifiable']);

export const Comparison = z.object({
  id: z.string().min(1),
  field: z.string(),
  severity: Severity,
  status: ComparisonStatus,
  title: z.string().min(1),
  explanation: z.string(),
  values: z.array(
    z.object({ docIndex: z.number().int().min(0), value: z.string().nullable(), quote: z.string().nullable() }),
  ),
});

const compareDocument = <D extends z.infer<typeof CompareDocType>, F extends z.ZodType>(docType: D, fields: F) =>
  z.object({
    /** Position of the file in the request, from 0. */
    index: z.number().int().min(0),
    docType: z.literal(docType),
    readQuality: ReadQualityOk,
    error: z.object({ code: z.string(), message: z.string() }).nullable(),
    /** null when error is set. */
    fields: fields.nullable(),
    /** Ids carry the document's position ("d0:S-SIG-SELLER"), so they are unique in the whole response. */
    flags: z.array(ResponseFlag),
  });

export const CompareDocument = z.union([
  compareDocument('tenancy', TenancyResponseFields),
  compareDocument('sale', SaleResponseFields),
  compareDocument('survey_plan', SurveyPlanResponseFields),
  compareDocument('authority_letter', AuthorityLetterResponseFields),
]);

export const CompareResponse = z.object({
  requestId: z.string().min(1),
  lang: Lang,
  documents: z.array(CompareDocument).min(1),
  comparisons: z.array(Comparison),
  summary: z.string(),
  checklist: z.array(ChecklistItem),
  disclaimer: z.string(),
});

const TextOnlyFlag = z.object({ id: z.string().min(1), title: z.string().min(1), explanation: z.string() });

/** /api/explain for a requestId from /api/compare: only the wording, in the new language. */
export const CompareExplainResponse = z.object({
  requestId: z.string().min(1),
  lang: Lang,
  summary: z.string(),
  checklist: z.array(ChecklistItem),
  comparisons: z.array(TextOnlyFlag),
  documents: z.array(z.object({ index: z.number().int().min(0), flags: z.array(TextOnlyFlag) })),
  /** Every document's flags in one list (the same entries as documents[].flags), for clients that read a flat list. */
  flags: z.array(TextOnlyFlag),
});

// ---- /api/message ----

export const MessageRecipient = z.enum(['landlord', 'seller', 'agent', 'other']);
export const MessageChannel = z.enum(['whatsapp', 'sms', 'email']);
export const MessageTone = z.enum(['polite', 'firm']);

export const MessageRequest = z.object({
  requestId: z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  flagIds: z.array(z.string().min(1).max(80)).min(1).max(30),
  recipient: MessageRecipient,
  channel: MessageChannel,
  tone: MessageTone,
  lang: Lang,
});

export const MessageResponse = z.object({
  /** Only for email; null for whatsapp and sms. */
  subject: z.string().min(1).nullable(),
  body: z.string().min(1),
});

export const ErrorResponse = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
    /** Optional detail, for example the multer code for upload errors (LIMIT_FILE_SIZE, LIMIT_FIELD_VALUE). */
    reason: z.string().optional(),
  }),
  requestId: z.string().optional(),
});

export type TenancyResponseFields = z.infer<typeof TenancyResponseFields>;
export type SaleResponseFields = z.infer<typeof SaleResponseFields>;
export type ResponseFlag = z.infer<typeof ResponseFlag>;
export type ChecklistItem = z.infer<typeof ChecklistItem>;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponse>;
export type ExplainResponse = z.infer<typeof ExplainResponse>;
export type SurveyPlanResponseFields = z.infer<typeof SurveyPlanResponseFields>;
export type AuthorityLetterResponseFields = z.infer<typeof AuthorityLetterResponseFields>;
export type KeyDate = z.infer<typeof KeyDate>;
export type KeyDateLabel = z.infer<typeof KeyDateLabel>;
export type Comparison = z.infer<typeof Comparison>;
export type CompareDocument = z.infer<typeof CompareDocument>;
export type CompareResponse = z.infer<typeof CompareResponse>;
export type CompareExplainResponse = z.infer<typeof CompareExplainResponse>;
export type MessageRequest = z.infer<typeof MessageRequest>;
export type MessageResponse = z.infer<typeof MessageResponse>;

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
    advancePayment: v(f.advancePayment),
    landlordNoticePeriod: v(f.landlordNoticePeriod),
    tenantNoticePeriod: v(f.tenantNoticePeriod),
    feesClause: v(f.feesClause),
    paymentClause: v(f.paymentClause),
    entryClause: v(f.entryClause),
    terminationClause: v(f.terminationClause),
    renewalClause: v(f.renewalClause),
    disputeClause: v(f.disputeClause),
    restrictionsClause: v(f.restrictionsClause),
    utilitiesClause: v(f.utilitiesClause),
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
    surveyPlanReference: v(f.surveyPlanReference),
    otherCharges: v(f.otherCharges),
  };
}

export function toSurveyPlanResponseFields(f: SurveyPlanFields, cfg: RulesConfig = rulesConfig): SurveyPlanResponseFields {
  const v = (field: TextField) => toFieldValue(field, cfg);
  return {
    ownerName: v(f.ownerName),
    location: v(f.location),
    plotSize: v(f.plotSize),
    planNumber: v(f.planNumber),
    surveyorName: v(f.surveyorName),
    surveyDate: v(f.surveyDate),
    beaconNumbers: v(f.beaconNumbers),
    coordinates: v(f.coordinates),
    lodgementStamp: v(f.lodgementStamp),
    signatures: { surveyor: signed(f.signatures.surveyor, cfg) },
  };
}

export function toAuthorityLetterResponseFields(
  f: AuthorityLetterFields,
  cfg: RulesConfig = rulesConfig,
): AuthorityLetterResponseFields {
  const v = (field: TextField) => toFieldValue(field, cfg);
  return {
    grantor: v(f.grantor),
    attorney: v(f.attorney),
    property: v(f.property),
    powers: v(f.powers),
    documentDate: v(f.documentDate),
    expiry: v(f.expiry),
    witnessName: v(f.witnessName),
    signatures: {
      grantor: signed(f.signatures.grantor, cfg),
      attorney: signed(f.signatures.attorney, cfg),
      witness: signed(f.signatures.witness, cfg),
    },
  };
}
