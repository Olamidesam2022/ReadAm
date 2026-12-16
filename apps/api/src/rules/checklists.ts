import type { CompareDocType, DocType } from '../schemas/fields.js';
import type { ChecklistItem } from '../schemas/contract.js';
import { baseFlagId } from './flagIds.js';

/**
 * Static "verify before you pay" checklists (PRD section 9). The list is built from:
 * 1. items linked to fired flags, in flag order,
 * 2. the base items for the document type,
 * 3. for land documents only (sale, survey plan, authority letter), a closing line that ends with
 *    "confirm with your state land registry". A tenancy has nothing to confirm at a land registry.
 * Ids are C-1, C-2 ... in that final order. Items are built in English; the explain step rewrites them
 * in the requested language, and `translateChecklist` gives the static Pidgin copy for the fallback.
 */

type L = { en: string; pcm: string };

export const REGISTRY_ITEM: L = {
  en: 'Requirements differ between states, so confirm with your state land registry.',
  pcm: 'Wetin dem need no be di same for every state, so confirm with your state land registry.',
};
export const REGISTRY_LINE = REGISTRY_ITEM.en;

/** Document types whose checklist ends with the land registry line. */
const LAND_TYPES = new Set<CompareDocType>(['sale', 'survey_plan', 'authority_letter']);
export const needsRegistryLine = (docTypes: readonly CompareDocType[]): boolean => docTypes.some((t) => LAND_TYPES.has(t));

const flagItems: Record<string, L> = {
  'T-NOTICE-MISSING': {
    en: 'Ask for a written notice clause before you sign.',
    pcm: 'Ask for notice clause wey dem write down before you sign.',
  },
  'T-RENT-DISCRETION': {
    en: 'Ask for the rent-review clause to say how often and by how much the rent can change.',
    pcm: 'Ask make di rent-review clause talk how often and by how much dem fit change di rent.',
  },
  'T-ADVANCE-EXCESSIVE': {
    en: "Ask to pay no more than one year's rent upfront, and get a receipt that says which period it covers.",
    pcm: 'Ask make you no pay pass one year rent upfront, and collect receipt wey show which period e cover.',
  },
  'T-CONTRADICTION': {
    en: 'Ask for the conflicting terms to be corrected so the agreement says one thing, before you pay.',
    pcm: 'Ask make dem correct di terms wey dey clash, so di agreement go talk one thing, before you pay.',
  },
  'T-DEPOSIT-NONREFUNDABLE': {
    en: 'Get it in writing that the deposit is refunded when you leave, less only the cost of damage you caused.',
    pcm: 'Make dem write am say dem go return di deposit when you comot, and remove only di cost of damage wey you cause.',
  },
  'T-DEPOSIT-UNCLEAR': {
    en: 'Get the deposit refund terms in writing before you pay the deposit.',
    pcm: 'Make dem write how dem go return di deposit before you pay am.',
  },
  'T-REPAIRS-STRUCTURAL': {
    en: 'Inspect the property with the landlord, note any existing faults in writing, and agree who pays for major repairs.',
    pcm: 'Check di house with landlord, write down any fault wey dey before, and agree who go pay for big repairs.',
  },
  'T-FEES-EXCESSIVE': {
    en: 'Ask for every fee to be listed with its amount, and get a receipt for each one.',
    pcm: 'Ask make dem list every fee with di amount, and collect receipt for each one.',
  },
  'T-NO-RECEIPT': {
    en: 'Pay by bank transfer where you can, and get a signed receipt for every payment.',
    pcm: 'Pay by bank transfer if you fit, and collect signed receipt for every payment.',
  },
  'T-ENTRY-NO-NOTICE': {
    en: 'Agree in writing how much notice the landlord gives before entering.',
    pcm: 'Agree for writing how much notice landlord go give before e enter.',
  },
  'T-TERMINATION-FORFEIT': {
    en: 'Get it in writing that unused rent is refunded if the tenancy ends early.',
    pcm: 'Make dem write am say dem go return di rent wey you never use if di tenancy end early.',
  },
  'T-NOTICE-UNEQUAL': {
    en: 'Ask for the same notice period for both landlord and tenant.',
    pcm: 'Ask make landlord and tenant get di same notice period.',
  },
  'T-AUTO-RENEW': {
    en: 'Ask for renewal and any new rent to need both signatures.',
    pcm: 'Ask make renewal and any new rent need di signature of both of una.',
  },
  'T-RIGHTS-WAIVED': {
    en: 'Ask for the clause that stops you going to court or a tribunal to be removed.',
    pcm: 'Ask make dem remove di clause wey stop you to go court or tribunal.',
  },
  'T-RESTRICTIONS-UNUSUAL': {
    en: 'Ask for the house rules about visitors, cooking or curfews to be removed or written clearly.',
    pcm: 'Ask make dem remove di house rules about visitors, cooking or curfew, or write dem clear.',
  },
  'T-PRIOR-BILLS': {
    en: 'Read the electricity and water meters on the day you move in, and photograph them.',
    pcm: 'Read di light and water meter di day you pack in, and snap dem.',
  },
  'T-SIG-LANDLORD': {
    en: 'Do not pay until the landlord has signed the agreement.',
    pcm: 'No pay until landlord don sign di agreement.',
  },
  'T-WITNESS-MISSING': {
    en: 'Have a witness sign and write their name on the agreement.',
    pcm: 'Make witness sign and write im name for di agreement.',
  },
  'S-SELLER-CAPACITY': {
    en: 'Ask to see the document that authorises the seller to sell, such as a family resolution signed by the family head and principal members, or a power of attorney.',
    pcm: 'Ask to see di paper wey give di seller power to sell, like family resolution wey family head and di main family members sign, or power of attorney.',
  },
  'S-PAYMENT-PARTIAL': {
    en: 'Get the balance amount and payment dates written down and signed by the seller.',
    pcm: 'Make dem write di balance and di dates wey you go pay, and make di seller sign am.',
  },
  'S-PAYMENT-NOT-ITEMISED': {
    en: 'Ask for a receipt that lists the land price and every other charge separately.',
    pcm: 'Ask for receipt wey list di land price and every other charge separate.',
  },
  'S-PROPERTY-VAGUE': {
    en: 'Ask for the plot size and boundaries to be written exactly as they appear on the survey plan.',
    pcm: 'Ask make dem write di plot size and boundary exactly as e dey for di survey plan.',
  },
  'S-SURVEY-PLAN-MISSING': {
    en: 'Ask for the survey plan number and write it on the document.',
    pcm: 'Ask for di survey plan number and write am for di paper.',
  },
  'S-SIG-SELLER': {
    en: 'Do not pay until the seller has signed the document.',
    pcm: 'No pay until di seller don sign di paper.',
  },
  'S-WITNESS-MISSING': {
    en: 'Have a witness for each side sign and write their name on the document.',
    pcm: 'Make witness for each side sign and write dem name for di paper.',
  },
  'V-PLAN-NUMBER-MISSING': {
    en: "Get the survey plan number and confirm it at the state surveyor-general's office.",
    pcm: "Collect di survey plan number and confirm am for di state surveyor-general's office.",
  },
  'V-BEACONS-MISSING': {
    en: 'Ask a registered surveyor to find the beacons on the land and check them against the plan.',
    pcm: 'Ask registered surveyor make e find di beacons for di land and check dem with di plan.',
  },
  'A-SALE-NOT-STATED': {
    en: 'Ask for a letter that names the land and says clearly that the person may sell it and receive payment.',
    pcm: 'Ask for letter wey name di land and talk clear say di person fit sell am and collect money.',
  },
  'A-SIG-GRANTOR': {
    en: 'Meet the owner or the family head and principal members, and ask them to confirm the authority in person.',
    pcm: 'Meet di owner or di family head and main family members, and ask dem make dem confirm di authority by themselves.',
  },
};

const baseItems: Record<DocType, L[]> = {
  tenancy: [
    {
      en: "Ask for the landlord's proof of ownership or authority to let the property.",
      pcm: 'Ask landlord to show proof say na im get di house, or say dem give am power to rent am out.',
    },
    { en: 'Get the notice and rent-review terms in writing.', pcm: 'Make sure say di notice and rent-review terms dey written down.' },
    { en: 'Get a receipt for every payment you make.', pcm: 'Collect receipt for every money wey you pay.' },
    { en: 'Photograph the signed agreement and keep one original copy.', pcm: 'Snap di signed agreement and keep one original copy.' },
  ],
  sale: [
    { en: 'Ask the seller for the original title document.', pcm: 'Ask di seller for di original title document.' },
    {
      en: 'Do an official search at the state land registry to confirm who owns the land.',
      pcm: 'Do official search for di state land registry to confirm who get di land.',
    },
    {
      en: "Confirm the survey plan with the state surveyor-general's office.",
      pcm: "Confirm di survey plan for di state surveyor-general's office.",
    },
    {
      en: "Ask for the seller's ID and receipts from past sales of the land.",
      pcm: 'Ask for di seller ID card and di receipts from when dem don sell di land before.',
    },
    {
      en: "Confirm whether governor's consent is needed for this transfer and who will apply for it.",
      pcm: "Confirm whether dis transfer need governor's consent, and who go apply for am.",
    },
    { en: 'Do not pay the balance until these checks are done.', pcm: 'No pay di balance until you don do all dis checks.' },
  ],
};

export function buildChecklist(docType: DocType, firedFlagIds: readonly string[]): ChecklistItem[] {
  const texts: string[] = [];
  for (const id of firedFlagIds) {
    const t = flagItems[id]?.en;
    if (t && !texts.includes(t)) texts.push(t);
  }
  texts.push(...baseItems[docType].map((i) => i.en));
  if (needsRegistryLine([docType])) texts.push(REGISTRY_LINE);
  return texts.map((text, i) => ({ id: `C-${i + 1}`, text }));
}

/** Checklist items for details that do not match in a comparison, keyed by comparison id. */
const mismatchItems: Record<string, L> = {
  'cmp-seller': {
    en: 'Ask the other party to explain, in writing, why the names on the documents are different.',
    pcm: 'Ask di other person make e explain for writing why di names for di papers no be di same.',
  },
  'cmp-authority': {
    en: 'Ask for an authority letter that names the person you are paying and this land.',
    pcm: 'Ask for authority letter wey name di person wey you dey pay and dis land.',
  },
  'cmp-owner': {
    en: 'Ask how the owner named on the survey plan is connected to the person who gave the authority.',
    pcm: 'Ask how di owner wey dey di survey plan take connect to di person wey give di authority.',
  },
  'cmp-buyer': {
    en: 'Check that your name is written the same way on every document.',
    pcm: 'Check say dem write your name di same way for every paper.',
  },
  'cmp-location': {
    en: 'Visit the land and confirm that its location matches every document.',
    pcm: 'Go see di land and confirm say di location match every paper.',
  },
  'cmp-plot-size': {
    en: 'Ask a registered surveyor to measure the land and check it against the survey plan before you pay.',
    pcm: 'Ask registered surveyor make e measure di land and check am with di survey plan before you pay.',
  },
  'cmp-price': {
    en: 'Get the agreed price confirmed in writing and signed by the seller.',
    pcm: 'Make di seller write and sign di price wey una agree.',
  },
  'cmp-rent': {
    en: 'Get the agreed rent confirmed in writing and signed by the landlord.',
    pcm: 'Make landlord write and sign di rent wey una agree.',
  },
};

const compareBaseItems: L[] = [
  { en: 'Keep the original of every document, and photograph each page.', pcm: 'Keep di original of every paper, and snap each page.' },
  {
    en: 'Do not pay until the documents agree, or you understand in writing why they do not.',
    pcm: 'No pay until di papers agree, or until dem explain for writing why dem no agree.',
  },
];

/**
 * The checklist for /api/compare: items for mismatched details, then items linked to every
 * document's fired flags (ids may carry a "d0:" prefix), then the base items, and the registry line
 * when at least one document is about land.
 */
export function buildCompareChecklist(
  mismatchIds: readonly string[],
  firedFlagIds: readonly string[],
  docTypes: readonly CompareDocType[] = ['sale'],
): ChecklistItem[] {
  const texts: string[] = [];
  const add = (t: string | undefined) => {
    if (t && !texts.includes(t)) texts.push(t);
  };
  for (const id of mismatchIds) add(mismatchItems[id]?.en);
  for (const id of firedFlagIds) add(flagItems[baseFlagId(id)]?.en);
  for (const t of compareBaseItems) add(t.en);
  if (needsRegistryLine(docTypes)) texts.push(REGISTRY_LINE);
  return texts.map((text, i) => ({ id: `C-${i + 1}`, text }));
}

const PCM_BY_EN = new Map<string, string>(
  [REGISTRY_ITEM, ...Object.values(flagItems), ...Object.values(baseItems).flat(), ...Object.values(mismatchItems), ...compareBaseItems].map(
    (i) => [i.en, i.pcm],
  ),
);

/** The static copy of a checklist item in `lang`. Unknown text is returned unchanged. */
export function translateChecklist(text: string, lang: 'en' | 'pcm'): string {
  return lang === 'pcm' ? (PCM_BY_EN.get(text) ?? text) : text;
}

/** Whether every item has static copy in `lang`. */
export const checklistHasStaticCopy = (items: readonly ChecklistItem[], lang: 'en' | 'pcm'): boolean =>
  lang === 'en' || items.every((c) => PCM_BY_EN.has(c.text));
