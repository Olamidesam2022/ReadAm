import { z } from 'zod';
import { ReadQuality, signature, text } from './fields.js';

/**
 * Power of attorney or family authority letter extraction schema.
 * Only compared, never analysed alone.
 */
export const AuthorityLetterFieldsSchema = z.object({
  grantor: text('Who gives the authority: the owner, the family or the family head, as written'),
  attorney: text('Who receives the authority to act, as written'),
  property: text('The land or property the letter is about, as written'),
  powers: text('Verbatim words that say what the person may do, for example "to sell, receive payment and sign"'),
  documentDate: text('Date of the letter'),
  expiry: text('Any end date, or words about when the authority ends or can be withdrawn'),
  witnessName: text('Name of a witness, if written'),
  signatures: z.object({
    grantor: signature('The owner, family head or family members giving the authority have signed'),
    attorney: signature('The person receiving the authority has signed'),
    witness: signature('At least one witness signature or thumbprint is present'),
  }),
});

export const AuthorityLetterExtractionSchema = z.object({
  readQuality: ReadQuality,
  looksLikeChosenType: z.boolean(),
  fields: AuthorityLetterFieldsSchema,
});

export type AuthorityLetterFields = z.infer<typeof AuthorityLetterFieldsSchema>;
export type AuthorityLetterExtraction = z.infer<typeof AuthorityLetterExtractionSchema>;
