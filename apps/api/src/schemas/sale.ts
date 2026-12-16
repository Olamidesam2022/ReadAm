import { z } from 'zod';
import { ReadQuality, signature, text } from './fields.js';
import { ExtractedKeyDates } from './keyDates.js';

/** Receipt of sale or deed of assignment extraction schema (backend tab section 5). */
export const SaleFieldsSchema = z.object({
  docKind: z
    .object({
      value: z.enum(['receipt', 'deed']).nullable(),
      confidence: z.number().min(0).max(1),
    })
    .describe('receipt for a receipt of sale or purchase receipt; deed for a deed of assignment or conveyance'),
  seller: text('Full name of the seller, vendor or assignor'),
  buyer: text('Full name of the buyer, purchaser or assignee'),
  sellerCapacity: text(
    'Capacity in which the seller signs or sells, for example owner, family representative, agent, attorney',
  ),
  authorityReference: text(
    'Any document the seller cites as authority to sell: power of attorney, letters of administration, family resolution or consent letter',
  ),
  property: text('Location of the land or plot'),
  plotSize: text('Size of the plot, as written'),
  boundaryDescription: text('Boundary description, beacons or neighbours, as written'),
  price: text('Total price with currency'),
  amountPaid: text('Amount paid on this receipt or deed, with currency'),
  paymentTerms: text('Payment schedule or balance terms'),
  titleReference: text('Title document, registration number or survey plan number'),
  surveyPlanReference: text('Survey plan number or reference, if the document mentions one'),
  otherCharges: text(
    'Charges besides the land price, as written: survey, documentation, legal or agency fees, family or community levies',
  ),
  governorConsentMentioned: z.boolean().describe("True only if the document mentions the governor's consent"),
  documentDate: text('Date of the document'),
  witnessName: text('Name of a witness, if written'),
  signatures: z.object({
    seller: signature('Seller signature or thumbprint is present'),
    buyer: signature('Buyer signature or thumbprint is present'),
    witness: signature('At least one witness signature or thumbprint is present'),
  }),
  blankWitnessLine: z
    .boolean()
    .describe('True if any witness signature line, box or section is left empty'),
});

export const SaleExtractionSchema = z.object({
  readQuality: ReadQuality,
  looksLikeChosenType: z.boolean(),
  fields: SaleFieldsSchema,
  keyDates: ExtractedKeyDates,
});

export type SaleFields = z.infer<typeof SaleFieldsSchema>;
export type SaleExtraction = z.infer<typeof SaleExtractionSchema>;
