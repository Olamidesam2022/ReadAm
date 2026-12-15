import { z } from 'zod';
import { ReadQuality, signature, text } from './fields.js';
import { ExtractedKeyDates } from './keyDates.js';

/** Tenancy agreement extraction schema (backend tab section 5). */
export const TenancyFieldsSchema = z.object({
  landlord: text('Full name of the landlord or lessor'),
  tenant: text('Full name of the tenant or lessee'),
  property: text('Property description: address, street, unit or flat'),
  rentAmount: text('Rent amount with currency, as written'),
  rentFrequency: text('How often rent is paid, for example per year or per month'),
  startDate: text('Start date of the tenancy, as written'),
  duration: text('Term of the tenancy, for example 1 year'),
  noticePeriod: text('Notice either side must give to end the tenancy'),
  rentReviewClause: text('Verbatim clause about rent changes or reviews, if any'),
  depositClause: text('Verbatim clause about a deposit or caution fee and its refund, if any'),
  repairsClause: text('Verbatim clause about who pays for repairs or maintenance, if any'),
  documentDate: text('Date the agreement was made or signed'),
  witnessName: text('Name of a witness, if written'),
  signatures: z.object({
    landlord: signature('Landlord signature or thumbprint is present'),
    tenant: signature('Tenant signature or thumbprint is present'),
    witness: signature('At least one witness signature or thumbprint is present'),
  }),
  blankWitnessLine: z
    .boolean()
    .describe('True if any witness signature line, box or section is left empty'),
});

export const TenancyExtractionSchema = z.object({
  readQuality: ReadQuality,
  looksLikeChosenType: z.boolean(),
  fields: TenancyFieldsSchema,
  keyDates: ExtractedKeyDates,
});

export type TenancyFields = z.infer<typeof TenancyFieldsSchema>;
export type TenancyExtraction = z.infer<typeof TenancyExtractionSchema>;
