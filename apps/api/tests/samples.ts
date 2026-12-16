import type { AuthorityLetterExtraction, AuthorityLetterFields } from '../src/schemas/authorityLetter.js';
import type { TextField } from '../src/schemas/fields.js';
import type { SaleExtraction, SaleFields } from '../src/schemas/sale.js';
import type { SurveyPlanExtraction, SurveyPlanFields } from '../src/schemas/surveyPlan.js';
import type { TenancyExtraction, TenancyFields } from '../src/schemas/tenancy.js';

/**
 * Extraction outputs for the five PRD demo samples (main tab section 12), as the model would return
 * them. Fictional names and addresses only. Used by the rule tests and to build fixtures/.
 */

export const t = (value: string, sourceText: string = value, confidence = 0.92): TextField => ({
  value,
  confidence,
  sourceText,
});
export const none = (): TextField => ({ value: null, confidence: 0, sourceText: null });
const sig = (present = true, confidence = 0.9) => ({ present, confidence });

// ---- Tenancy ----

/** Sample E: a clean, complete tenancy agreement. Fires no flags. */
export function cleanTenancyFields(): TenancyFields {
  return {
    landlord: t('Mrs Grace Udo'),
    tenant: t('Bassey Effiong'),
    property: t('Flat 3, 22 Marian Road, Calabar'),
    rentAmount: t('N450,000', 'the sum of N450,000 (Four Hundred and Fifty Thousand Naira)'),
    rentFrequency: t('per annum'),
    startDate: t('1st February 2027'),
    duration: t('one (1) year'),
    noticePeriod: t(
      "three (3) months' notice",
      "Either party may end this tenancy by giving three (3) months' notice in writing.",
    ),
    rentReviewClause: t(
      'Rent may be reviewed at renewal by mutual agreement of both parties.',
      'Rent may be reviewed at renewal by mutual agreement of both parties.',
    ),
    depositClause: t(
      'A caution deposit of N50,000 shall be refunded at the end of the tenancy, less the cost of any damage.',
    ),
    repairsClause: t('The Landlord shall bear the cost of structural repairs; the Tenant shall bear minor repairs.'),
    documentDate: t('10th January 2027'),
    witnessName: t('Mr Okon Archibong'),
    signatures: { landlord: sig(), tenant: sig(), witness: sig() },
    blankWitnessLine: false,
    advancePayment: none(),
    landlordNoticePeriod: none(),
    tenantNoticePeriod: none(),
    feesClause: none(),
    paymentClause: none(),
    entryClause: none(),
    terminationClause: none(),
    renewalClause: none(),
    disputeClause: none(),
    restrictionsClause: none(),
    utilitiesClause: none(),
    conflictNote: none(),
    unfairClauses: [],
  };
}

/** Sample A: no notice period; rent reviewed "from time to time". Matches the PRD section 7 example. */
export function sampleATenancyFields(): TenancyFields {
  return {
    ...cleanTenancyFields(),
    landlord: t('Mr A. Okon', 'Mr A. Okon', 0.92),
    tenant: t('Ada Bassey', 'Ada Bassey', 0.9),
    property: t('2-bedroom flat, 14 Ikot Ekpene Rd, Calabar', '2-bedroom flat, 14 Ikot Ekpene Rd, Calabar', 0.88),
    rentAmount: t('NGN 600,000 per year', 'NGN 600,000 per year', 0.95),
    rentFrequency: t('per year', 'per year', 0.95),
    startDate: t('1st January 2027'),
    duration: t('1 year', 'for a term of 1 year', 0.9),
    noticePeriod: none(),
    rentReviewClause: t(
      'rent may be reviewed by the Landlord from time to time',
      'rent may be reviewed by the Landlord from time to time',
    ),
    depositClause: none(),
    documentDate: t('15th December 2026'),
    witnessName: t('Mr Effiong Etim'),
  };
}

/** Sample B: no witness; undated. */
export function sampleBTenancyFields(): TenancyFields {
  return {
    ...cleanTenancyFields(),
    witnessName: none(),
    documentDate: none(),
    signatures: { landlord: sig(), tenant: sig(), witness: sig(false, 0.9) },
  };
}

/** Partial result: read quality poor, several fields not found. */
export function partialTenancyFields(): TenancyFields {
  return {
    ...cleanTenancyFields(),
    landlord: t('Mr Etim Bassey', 'Mr Etim Bassey', 0.7),
    tenant: t('Ini Okon', 'Ini Okon', 0.65),
    property: t('Room 4, 9 Atimbo Road, Calabar', 'Room 4, 9 Atimbo Road, Calabar', 0.6),
    rentAmount: t('N180,000 per annum', 'N180,000 per annum', 0.55),
    rentFrequency: t('per annum', 'per annum', 0.55),
    startDate: none(),
    duration: { value: '1 yr', confidence: 0.2, sourceText: '1 yr' }, // too unsure: treated as missing
    noticePeriod: none(),
    rentReviewClause: none(),
    depositClause: none(),
    repairsClause: none(),
    documentDate: none(),
    witnessName: t('Mrs Affiong Eyo', 'Mrs Affiong Eyo', 0.5),
  };
}

export const tenancyExtraction = (
  fields: TenancyFields,
  readQuality: TenancyExtraction['readQuality'] = 'good',
): TenancyExtraction => ({ readQuality, looksLikeChosenType: true, fields });

// ---- Sale ----

/** A clean deed of assignment: fires no flags. Base for the sale rule tests. */
export function cleanSaleFields(): SaleFields {
  return {
    docKind: { value: 'deed', confidence: 0.95 },
    seller: t('Mr Edet Okon Ita'),
    buyer: t('Mrs Nkoyo Bassey'),
    sellerCapacity: t('beneficial owner', 'as beneficial owner'),
    authorityReference: none(),
    property: t('Plot 12, Satellite Town, Calabar'),
    plotSize: t('648 square metres'),
    boundaryDescription: t(
      'beacons CR4471A, CR4471B, CR4471C and CR4471D',
      'delineated by survey beacons CR4471A, CR4471B, CR4471C and CR4471D',
    ),
    price: t('N4,500,000', 'the total sum of N4,500,000 (Four Million Five Hundred Thousand Naira)'),
    amountPaid: t('N4,500,000', 'receipt of the sum of N4,500,000 is hereby acknowledged'),
    paymentTerms: none(),
    titleReference: t('Survey Plan No. CR/4471/2025', 'Survey Plan No. CR/4471/2025'),
    surveyPlanReference: t('CR/4471/2025', 'Survey Plan No. CR/4471/2025'),
    otherCharges: none(),
    governorConsentMentioned: true,
    documentDate: t('3rd March 2027'),
    witnessName: t('Mr Ekpo Asuquo'),
    signatures: { seller: sig(), buyer: sig(), witness: sig() },
    blankWitnessLine: false,
  };
}

/** Sample C: seller signs as family representative; vague boundaries; no title or survey plan. */
export function sampleCSaleFields(): SaleFields {
  return {
    ...cleanSaleFields(),
    docKind: { value: 'receipt', confidence: 0.93 },
    seller: t('Chief Okon Edet'),
    buyer: t('Emeka Nwosu'),
    sellerCapacity: t(
      'accredited family representative of the Edet family',
      'as the accredited family representative of the Edet family',
    ),
    property: t('Ikot Ansa, Calabar Municipality', 'situate at Ikot Ansa, Calabar Municipality'),
    plotSize: t('one plot (100ft by 50ft)'),
    boundaryDescription: t('bounded by the stream and the bush path', 'bounded by the stream and the bush path'),
    price: t('N3,000,000', 'the sum of N3,000,000 (Three Million Naira) only'),
    amountPaid: t('N3,000,000', 'received the sum of N3,000,000 (Three Million Naira) only'),
    titleReference: none(),
    surveyPlanReference: none(),
    governorConsentMentioned: false,
    documentDate: t('20th November 2026'),
    witnessName: t('Mr Bassey Ene'),
  };
}

/** Sample D: deed of assignment without governor's consent; one witness space blank. */
export function sampleDSaleFields(): SaleFields {
  return { ...cleanSaleFields(), governorConsentMentioned: false, blankWitnessLine: true };
}

export const saleExtraction = (
  fields: SaleFields,
  readQuality: SaleExtraction['readQuality'] = 'good',
): SaleExtraction => ({ readQuality, looksLikeChosenType: true, fields });

// ---- Survey plan and authority letter (compare only) ----

/** A clean survey plan for the same plot as cleanSaleFields(). Fires no flags and matches it. */
export function cleanSurveyPlanFields(): SurveyPlanFields {
  return {
    ownerName: t('Mr Edet Okon Ita', 'PLAN SHEWING LANDED PROPERTY OF MR EDET OKON ITA'),
    location: t('Satellite Town, Calabar', 'AT SATELLITE TOWN, CALABAR MUNICIPALITY'),
    plotSize: t('648.00 sq. metres', 'AREA = 648.00 SQ. METRES'),
    planNumber: t('CR/4471/2025'),
    surveyorName: t('Surv. Bassey Etim'),
    surveyDate: t('12th January 2025'),
    beaconNumbers: t('CR4471A, CR4471B, CR4471C, CR4471D'),
    coordinates: none(),
    lodgementStamp: t('Lodged at the Office of the Surveyor-General, Cross River State'),
    signatures: { surveyor: sig() },
  };
}

export const surveyPlanExtraction = (fields: SurveyPlanFields): SurveyPlanExtraction => ({
  readQuality: 'good',
  looksLikeChosenType: true,
  fields,
});

/** A clean family authority letter naming the seller in cleanSaleFields(). Fires no flags. */
export function cleanAuthorityLetterFields(): AuthorityLetterFields {
  return {
    grantor: t('The Ita Family', 'We, the Ita Family of Satellite Town'),
    attorney: t('Mr Edet Okon Ita'),
    property: t('Plot 12, Satellite Town, Calabar'),
    powers: t('to sell, receive payment and sign all documents', 'is hereby authorised to sell, receive payment and sign all documents'),
    documentDate: t('1st February 2027'),
    expiry: none(),
    witnessName: t('Mr Ekpo Asuquo'),
    signatures: { grantor: sig(), attorney: sig(), witness: sig() },
  };
}

export const authorityLetterExtraction = (fields: AuthorityLetterFields): AuthorityLetterExtraction => ({
  readQuality: 'good',
  looksLikeChosenType: true,
  fields,
});
