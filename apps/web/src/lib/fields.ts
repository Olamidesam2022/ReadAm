import type {
  AuthorityLetterFields,
  DocType,
  FieldValue,
  SaleFields,
  SurveyPlanFields,
  TenancyFields,
  TypedFields,
} from '../api/schemas';
import type { Strings } from './i18n';

/** Below this, a detail is shown with "Please double-check". */
export const LOW_CONFIDENCE = 0.7;

type ValueKeys<F> = { [K in keyof F]: F[K] extends FieldValue ? K : never }[keyof F] & string;
type SignerKeys<F> = F extends { signatures: infer S } ? keyof S & string : never;

/** Every detail name the backend can send, across all document types. */
export type FieldKey =
  | ValueKeys<TenancyFields>
  | ValueKeys<SaleFields>
  | ValueKeys<SurveyPlanFields>
  | ValueKeys<AuthorityLetterFields>
  | 'docKind'
  | 'governorConsentMentioned';

export type SignerKey =
  | SignerKeys<TenancyFields>
  | SignerKeys<SaleFields>
  | SignerKeys<SurveyPlanFields>
  | SignerKeys<AuthorityLetterFields>;

interface Spec<F> {
  /** Rows of "What we read", in order. */
  rows: ReadonlyArray<ValueKeys<F>>;
  /** The main details. If more than a few are missing, the paper was probably not read well. */
  core: ReadonlyArray<ValueKeys<F>>;
  signers: ReadonlyArray<SignerKeys<F>>;
  /** Where the property is, for the registry guide link. */
  place: ValueKeys<F>;
}

const SPECS: {
  tenancy: Spec<TenancyFields>;
  sale: Spec<SaleFields>;
  survey_plan: Spec<SurveyPlanFields>;
  authority_letter: Spec<AuthorityLetterFields>;
} = {
  tenancy: {
    rows: [
      'landlord',
      'tenant',
      'property',
      'rentAmount',
      'rentFrequency',
      'duration',
      'startDate',
      'noticePeriod',
      'rentReviewClause',
      'depositClause',
      'repairsClause',
      'documentDate',
      'witnessName',
    ],
    core: ['landlord', 'tenant', 'property', 'rentAmount', 'duration'],
    signers: ['landlord', 'tenant', 'witness'],
    place: 'property',
  },
  sale: {
    rows: [
      'seller',
      'buyer',
      'sellerCapacity',
      'authorityReference',
      'property',
      'plotSize',
      'boundaryDescription',
      'price',
      'amountPaid',
      'paymentTerms',
      'titleReference',
      'documentDate',
      'witnessName',
    ],
    core: ['seller', 'buyer', 'property', 'price'],
    signers: ['seller', 'buyer', 'witness'],
    place: 'property',
  },
  survey_plan: {
    rows: ['ownerName', 'location', 'plotSize', 'planNumber', 'surveyorName', 'surveyDate', 'beaconNumbers', 'coordinates', 'lodgementStamp'],
    core: ['ownerName', 'location', 'plotSize', 'planNumber'],
    signers: ['surveyor'],
    place: 'location',
  },
  authority_letter: {
    rows: ['grantor', 'attorney', 'property', 'powers', 'documentDate', 'expiry', 'witnessName'],
    core: ['grantor', 'attorney', 'property', 'powers'],
    signers: ['grantor', 'attorney', 'witness'],
    place: 'property',
  },
};

function spec(docType: DocType): Spec<Record<string, FieldValue>> {
  return SPECS[docType] as unknown as Spec<Record<string, FieldValue>>;
}

function valueOf(typed: TypedFields, key: string): FieldValue {
  const field = (typed.fields as unknown as Record<string, FieldValue | undefined>)[key];
  return field ?? { value: null, confidence: 0 };
}

export interface FieldRow {
  key: FieldKey;
  label: string;
  value: string;
  confidence: number;
  /** Shown with "Please double-check". */
  unsure: boolean;
}

/** The details that were found, in reading order. Details that were not found are left out and counted. */
export function readFieldRows(typed: TypedFields, t: Strings): { rows: FieldRow[]; notFound: number } {
  const rows: FieldRow[] = [];
  let notFound = 0;
  const push = (key: FieldKey, value: string | null, confidence: number) => {
    if (value === null) {
      notFound += 1;
      return;
    }
    rows.push({ key, label: t.read.fieldNames[key], value, confidence, unsure: confidence < LOW_CONFIDENCE });
  };

  if (typed.docType === 'sale') {
    const { docKind } = typed.fields;
    push('docKind', docKind.value ? t.read.docKinds[docKind.value] : null, docKind.confidence);
  }
  for (const key of spec(typed.docType).rows) {
    const field = valueOf(typed, key);
    push(key as FieldKey, field.value, field.confidence);
    if (typed.docType === 'sale' && key === 'titleReference' && typed.fields.governorConsentMentioned !== null) {
      // A yes/no answer, never "not found": the backend always says whether it saw it.
      rows.push({
        key: 'governorConsentMentioned',
        label: t.read.fieldNames.governorConsentMentioned,
        value: typed.fields.governorConsentMentioned ? t.read.yes : t.read.no,
        confidence: 1,
        unsure: false,
      });
    }
  }
  return { rows, notFound };
}

export interface SignatureRow {
  key: SignerKey;
  label: string;
  /** null: the backend did not say. */
  signed: boolean | null;
}

export function signatureRows(typed: TypedFields, t: Strings): SignatureRow[] {
  const signatures = typed.fields.signatures as Record<string, boolean | null | undefined>;
  return spec(typed.docType).signers.map((key) => ({
    key: key as SignerKey,
    label: t.read.signers[key as SignerKey],
    signed: signatures[key] ?? null,
  }));
}

export function signatureText(row: SignatureRow, t: Strings): string {
  return row.signed === true ? t.read.signed : row.signed === false ? t.read.notSigned : t.read.signUnclear;
}

/** Where the property is, if the paper says. */
export function placeOf(typed: TypedFields | null): string | null {
  return typed ? valueOf(typed, spec(typed.docType).place).value : null;
}

/** How many of the main details are missing. */
export function countMissingCoreFields(typed: TypedFields): number {
  return spec(typed.docType).core.filter((key) => valueOf(typed, key).value === null).length;
}
