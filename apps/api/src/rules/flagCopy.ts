/**
 * Static English copy for every flag id: a title, a plain explanation and one question the user can ask.
 * Used as the default title sent to the explain prompt, and as the fallback when the explain step fails.
 * Wording rule: say "commonly causes disputes", never "illegal" or "invalid" (PRD section 10).
 */
export type FlagCopy = { title: string; explanation: string; question: string };

export const flagCopy: Record<string, FlagCopy> = {
  // ---- Tenancy ----
  'T-PARTIES-MISSING': {
    title: 'Landlord or tenant name is missing',
    explanation:
      'The agreement does not clearly name both the landlord and the tenant. Without full names it can be hard to show who agreed to what.',
    question: 'Can we write the full names of the landlord and the tenant on the agreement?',
  },
  'T-PROPERTY-VAGUE': {
    title: 'Property is not clearly described',
    explanation:
      'The agreement does not give a full address or unit for the property. A vague description commonly causes disputes about what was rented.',
    question: 'Can we add the full address and the flat or unit number to the agreement?',
  },
  'T-DURATION-MISSING': {
    title: 'Start date or length of tenancy is missing',
    explanation:
      'The agreement does not clearly say when the tenancy starts or how long it lasts, so it is unclear when rent is next due or when it ends.',
    question: 'Can we write the start date and the length of the tenancy into the agreement?',
  },
  'T-RENT-MISSING': {
    title: 'Rent amount or payment schedule is missing',
    explanation:
      'The agreement does not clearly state how much rent is due or how often it is paid. This commonly causes disputes about money owed.',
    question: 'Can we write the exact rent and how often it is paid into the agreement?',
  },
  'T-RENT-DISCRETION': {
    title: 'Landlord can raise rent at will',
    explanation:
      'This clause lets the landlord change the rent without your agreement. Rent changes that one side decides alone commonly cause disputes.',
    question: 'Can we agree in writing how often rent can be reviewed and by how much?',
  },
  'T-NOTICE-MISSING': {
    title: 'No notice period stated',
    explanation:
      'The agreement does not say how much notice either side must give to end the tenancy. You could be asked to leave with very little warning.',
    question: 'How much notice will each of us give before ending the tenancy, and can we put it in writing?',
  },
  'T-NOTICE-SHORT': {
    title: 'Very short notice period',
    explanation:
      'The notice period is less than one month for a yearly tenancy. That may not give you enough time to find a new place.',
    question: 'Can we agree a longer notice period, of at least one month, in writing?',
  },
  'T-DEPOSIT-UNCLEAR': {
    title: 'Deposit refund terms are unclear',
    explanation:
      'A deposit or caution fee is mentioned, but the agreement does not say when or how it will be returned. This commonly causes disputes when the tenancy ends.',
    question: 'When and how will the deposit be returned, and what can be deducted from it?',
  },
  'T-REPAIRS-UNCLEAR': {
    title: 'No statement on who pays for repairs',
    explanation:
      'The agreement does not say who pays for repairs or maintenance. Repair costs commonly cause disputes between landlords and tenants.',
    question: 'Who pays for repairs, and can we write that into the agreement?',
  },
  'T-SIG-LANDLORD': {
    title: 'Landlord signature is missing',
    explanation:
      'There is no landlord signature on the agreement. An unsigned agreement is harder to rely on if a disagreement comes up.',
    question: 'Will the landlord sign the agreement before I pay?',
  },
  'T-SIG-TENANT': {
    title: 'Tenant signature is missing',
    explanation:
      'There is no tenant signature on the agreement. Both sides signing shows that both agreed to the same terms.',
    question: 'Can we both sign the same copy of the agreement?',
  },
  'T-WITNESS-MISSING': {
    title: 'No witness name or signature',
    explanation:
      'The agreement has no witness name or signature, or a witness space is left blank. A witness helps confirm that the agreement was signed.',
    question: 'Can someone we both trust witness the signing and write their name?',
  },
  'T-DATE-MISSING': {
    title: 'Agreement is not dated',
    explanation:
      'The agreement does not show the date it was made. Dates matter for working out when rent and notice periods begin.',
    question: 'Can we write the date on the agreement when we sign it?',
  },

  // ---- Sale ----
  'S-SELLER-MISSING': {
    title: 'Seller name is missing',
    explanation:
      'The document does not clearly name the seller. Without a full name it is hard to check who you are paying.',
    question: "Can the seller's full name be written on the document?",
  },
  'S-SELLER-CAPACITY': {
    title: 'Seller acts for someone else without proof of authority',
    explanation:
      'The seller signs as a representative, agent or similar, and no document showing their authority to sell is mentioned. This commonly causes disputes, especially with family land.',
    question: 'Can you show me the document that authorises you to sell this land, signed by the family or the owner?',
  },
  'S-BUYER-MISSING': {
    title: 'Buyer name is missing',
    explanation:
      'The document does not clearly name the buyer. Your name should be on any document that records your payment.',
    question: 'Can my full name be written on the document as the buyer?',
  },
  'S-PROPERTY-VAGUE': {
    title: 'Plot is not clearly described',
    explanation:
      'The document does not clearly give the plot size, location or boundaries. Vague boundaries commonly cause disputes with neighbours and other buyers.',
    question: 'Can we add the plot size, exact location and boundary details from the survey plan?',
  },
  'S-PRICE-MISSING': {
    title: 'Price is missing or does not match',
    explanation:
      'The document does not state the total price clearly, or the amount paid does not match the total. This commonly causes disputes about what is still owed.',
    question: 'Can we write the total price and the amount paid so they clearly match?',
  },
  'S-PAYMENT-PARTIAL': {
    title: 'Part payment with no balance terms',
    explanation:
      'The document shows a part payment but does not say how or when the balance will be paid. This commonly causes disputes about the remaining money.',
    question: 'Can we write down the balance amount and the dates it will be paid?',
  },
  'S-TITLE-NOT-REFERENCED': {
    title: 'No title document or survey plan mentioned',
    explanation:
      'The document does not mention a title document, registration number or survey plan number. These help you check that the seller owns the land.',
    question: 'Which title document and survey plan number cover this land, and can I see the originals?',
  },
  'S-CONSENT-NOT-MENTIONED': {
    title: "Governor's consent is not mentioned",
    explanation:
      "This deed of assignment does not mention the governor's consent. In many states a transfer needs that consent before it is recognised.",
    question: "Who will apply for the governor's consent for this transfer, and who pays for it?",
  },
  'S-SIG-SELLER': {
    title: 'Seller signature is missing',
    explanation:
      'There is no seller signature on the document. A payment record without the seller signing is harder to rely on later.',
    question: 'Will the seller sign this document in front of a witness?',
  },
  'S-WITNESS-MISSING': {
    title: 'Witness name or signature is missing',
    explanation:
      'The document is missing a witness name or signature, or a witness space is left blank. Witnesses help confirm that the sale took place.',
    question: 'Can a witness for each side sign and write their name on the document?',
  },
  'S-DATE-MISSING': {
    title: 'Document is not dated',
    explanation:
      'The document does not show the date it was made. The date matters when checking payments and ownership history.',
    question: 'Can we write the date on the document when it is signed?',
  },
};

/** Fallback explanation: the plain explanation followed by the question (every explanation ends with a question). */
export function fallbackExplanation(id: string): { title: string; explanation: string } {
  const copy = flagCopy[id];
  if (!copy) return { title: id, explanation: 'Please check this part of the document carefully.' };
  return { title: copy.title, explanation: `${copy.explanation} Ask: "${copy.question}"` };
}
