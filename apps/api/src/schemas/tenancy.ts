import { z } from 'zod';
import { ReadQuality, signature, text } from './fields.js';
import { ExtractedKeyDates } from './keyDates.js';

/** Clause fields the model may judge as clearly unfair when no rule covers them (rules/tenancy.ts). */
export const TENANCY_CLAUSE_FIELDS = [
  'rentReviewClause',
  'depositClause',
  'repairsClause',
  'noticePeriod',
  'advancePayment',
  'feesClause',
  'paymentClause',
  'entryClause',
  'terminationClause',
  'renewalClause',
  'disputeClause',
  'restrictionsClause',
  'utilitiesClause',
] as const;
export const TenancyClauseField = z.enum(TENANCY_CLAUSE_FIELDS);
export type TenancyClauseField = z.infer<typeof TenancyClauseField>;

/** Tenancy agreement extraction schema (backend tab section 5). */
export const TenancyFieldsSchema = z.object({
  landlord: text('Full name of the landlord or lessor'),
  tenant: text('Full name of the tenant or lessee'),
  property: text('Property description: address, street, unit or flat'),
  rentAmount: text('Rent amount with currency, as written'),
  rentFrequency: text('How often rent is paid, for example per year or per month'),
  startDate: text('Start date of the tenancy, as written'),
  duration: text('Length of the tenancy term only, for example 1 year. Never the amount of rent paid in advance'),
  advancePayment: text(
    'How much rent must be paid upfront or in advance, as written, for example "two (2) years rent in advance". Not the length of the tenancy',
  ),
  noticePeriod: text('Notice either side must give to end the tenancy'),
  landlordNoticePeriod: text('Notice the landlord must give, only if stated separately from the tenant'),
  tenantNoticePeriod: text('Notice the tenant must give, only if stated separately from the landlord'),
  rentReviewClause: text('Verbatim clause about rent changes or reviews, if any'),
  depositClause: text('Verbatim clause about a deposit or caution fee and its refund, if any'),
  repairsClause: text('Verbatim clause about who pays for repairs or maintenance, if any'),
  feesClause: text('Verbatim clause or list of charges besides rent: agency fee, agreement or legal fee, commission, levies'),
  paymentClause: text('Verbatim clause on how rent is paid (cash, transfer, cheque) and whether receipts are given'),
  entryClause: text('Verbatim clause on when the landlord or agent may enter or inspect the property'),
  terminationClause: text('Verbatim clause on the landlord ending the tenancy early, forfeiture or re-entry, and any refund'),
  renewalClause: text('Verbatim clause on renewing the tenancy and the rent on renewal'),
  disputeClause: text('Verbatim clause on disputes, courts, tribunals, arbitration, or the tenant giving up rights'),
  restrictionsClause: text("Verbatim clause on rules about the tenant's personal life: visitors, guests, cooking, curfews"),
  utilitiesClause: text('Verbatim clause on bills (electricity, water, waste), including bills from before the tenant moved in'),
  conflictNote: text(
    'Only if two clauses contradict each other: value is a short description, sourceText is one of the two clauses verbatim',
  ),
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
  unfairClauses: z
    .array(
      z.object({
        field: TenancyClauseField,
        reason: z.string().describe('One short sentence: why this clause is clearly unfair to the tenant'),
      }),
    )
    .describe('Clauses that are clearly unfair to the tenant. Empty if none.'),
});

export const TenancyExtractionSchema = z.object({
  readQuality: ReadQuality,
  looksLikeChosenType: z.boolean(),
  fields: TenancyFieldsSchema,
  keyDates: ExtractedKeyDates,
});

export type TenancyFields = z.infer<typeof TenancyFieldsSchema>;
export type TenancyExtraction = z.infer<typeof TenancyExtractionSchema>;
