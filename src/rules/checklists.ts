import type { DocType } from '../schemas/fields.js';
import type { ChecklistItem } from '../schemas/contract.js';

/**
 * Static "verify before you pay" checklists (PRD section 9). The list is built from:
 * 1. items linked to fired flags, in flag order,
 * 2. the base items for the document type,
 * 3. a closing line that ends with "confirm with your state land registry".
 * Ids are C-1, C-2 ... in that final order.
 */

export const REGISTRY_LINE = 'Requirements differ between states, so confirm with your state land registry.';

const flagItems: Record<string, string> = {
  'T-NOTICE-MISSING': 'Ask for a written notice clause before you sign.',
  'T-RENT-DISCRETION': 'Ask for the rent-review clause to say how often and by how much the rent can change.',
  'T-DEPOSIT-UNCLEAR': 'Get the deposit refund terms in writing before you pay the deposit.',
  'T-SIG-LANDLORD': 'Do not pay until the landlord has signed the agreement.',
  'T-WITNESS-MISSING': 'Have a witness sign and write their name on the agreement.',
  'S-SELLER-CAPACITY':
    'Ask to see the document that authorises the seller to sell, such as a family resolution signed by the family head and principal members, or a power of attorney.',
  'S-PAYMENT-PARTIAL': 'Get the balance amount and payment dates written down and signed by the seller.',
  'S-PROPERTY-VAGUE': 'Ask for the plot size and boundaries to be written exactly as they appear on the survey plan.',
  'S-WITNESS-MISSING': 'Have a witness for each side sign and write their name on the document.',
};

const baseItems: Record<DocType, string[]> = {
  tenancy: [
    "Ask for the landlord's proof of ownership or authority to let the property.",
    'Get the notice and rent-review terms in writing.',
    'Get a receipt for every payment you make.',
    'Photograph the signed agreement and keep one original copy.',
  ],
  sale: [
    'Ask the seller for the original title document.',
    'Do an official search at the state land registry to confirm who owns the land.',
    "Confirm the survey plan with the state surveyor-general's office.",
    "Ask for the seller's ID and receipts from past sales of the land.",
    "Confirm whether governor's consent is needed for this transfer and who will apply for it.",
    'Do not pay the balance until these checks are done.',
  ],
};

export function buildChecklist(docType: DocType, firedFlagIds: readonly string[]): ChecklistItem[] {
  const texts: string[] = [];
  for (const id of firedFlagIds) {
    const t = flagItems[id];
    if (t && !texts.includes(t)) texts.push(t);
  }
  texts.push(...baseItems[docType], REGISTRY_LINE);
  return texts.map((text, i) => ({ id: `C-${i + 1}`, text }));
}
