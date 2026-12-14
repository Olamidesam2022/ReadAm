import type { Lang } from '../api/schemas';

/**
 * All registry guide content.
 *
 * Rules for editing:
 * - Do not guess. Leave a contact detail as null until someone has confirmed it with the office.
 * - When you confirm something, set `needsVerification: false` and `lastChecked: 'YYYY-MM-DD'`.
 * - The steps are general on purpose. Put anything that only applies to one state in that state's entry.
 */

export const GUIDE_SECTION_IDS = ['land-search', 'survey-plan', 'governors-consent', 'documents', 'what-to-ask', 'red-flags'] as const;
export type GuideSectionId = (typeof GUIDE_SECTION_IDS)[number];

export interface OfficeDetails {
  name: Record<Lang, string>;
  address: string | null;
  phone: string | null;
  website: string | null;
  hours: string | null;
  fees: string | null;
  needsVerification: boolean;
  /** "YYYY-MM-DD", or null if nobody has checked yet. */
  lastChecked: string | null;
}

export interface GuideSection {
  steps: Record<Lang, readonly string[]>;
  office: OfficeDetails | null;
  needsVerification: boolean;
  lastChecked: string | null;
}

export interface RegistryGuide {
  slug: string;
  name: string;
  /** Words in a property description that point to this state. Lower case. */
  places: readonly string[];
  sections: Record<GuideSectionId, GuideSection>;
}

const GENERAL_STEPS: Record<GuideSectionId, Record<Lang, readonly string[]>> = {
  'land-search': {
    en: [
      'Ask which state office keeps land records for the area where the land is. It is usually called the land registry.',
      'Ask the office how to apply for an official search, what it costs and how long it takes.',
      'Give the details you have, such as the title number, the survey plan number, the location and the name of the owner.',
      'Ask for the result in writing. Check the owner, the size and the location against your papers.',
      'Ask if any loan, court case or other claim is recorded against the land.',
      'If you are not sure what the result means, ask a property lawyer to read it with you.',
    ],
    pcm: [
      'Ask which state office dey keep land record for di area wey di land dey. Dem dey usually call am land registry.',
      'Ask di office how you go take apply for official search, how much e be and how long e go take.',
      'Give dem di details wey you get, like title number, survey plan number, where di land dey and di owner name.',
      'Ask make dem give you di result for writing. Check di owner, di size and di location with your papers.',
      'Ask if any loan, court case or anoda person claim dey on top di land.',
      'If you no understand di result, ask property lawyer make e read am with you.',
    ],
  },
  'survey-plan': {
    en: [
      'Ask the seller for a clear copy of the survey plan. Look for the plan number, the date, the size and the name of the surveyor.',
      "Ask the state surveyor-general's office how to confirm that the plan is in their records.",
      'Ask if the land falls inside an area the government has taken or kept for its own use.',
      'Think about hiring your own registered surveyor to visit the land and compare it with the plan.',
      'Check that the size and boundaries on the plan match what the seller showed you and what is in the receipt or deed.',
    ],
    pcm: [
      'Ask di seller for clear copy of di survey plan. Look for di plan number, di date, di size and di surveyor name.',
      'Ask di state surveyor-general office how you go take confirm say di plan dey for dia record.',
      'Ask if di land dey inside area wey government don take or keep for im own use.',
      'You fit hire your own registered surveyor make e go di land and compare am with di plan.',
      'Check say di size and boundary for di plan match wetin di seller show you and wetin dey di receipt or deed.',
    ],
  },
  'governors-consent': {
    en: [
      "Some land sales and transfers need the governor's consent. Ask a property lawyer if yours is one of them.",
      'Ask the seller if consent was given when they got the land, and ask to see the paper.',
      'Ask the land registry how the application works, what it costs and who normally applies.',
      'Agree in writing who will apply and who will pay, before you pay for the land.',
      'Keep copies of everything you submit and every receipt you are given.',
    ],
    pcm: [
      "Some land sale and transfer need governor's consent. Ask property lawyer if your own need am.",
      'Ask di seller if dem give am consent when e get di land, and ask make e show you di paper.',
      'Ask di land registry how di application dey work, how much e be and who suppose apply.',
      'Agree for writing who go apply and who go pay, before you pay for di land.',
      'Keep copy of everytin wey you submit and every receipt wey dem give you.',
    ],
  },
  documents: {
    en: [
      'Copies of the papers you were given, such as the receipt, deed, certificate or survey plan.',
      'Any title number, plan number or file number written on those papers.',
      'The full name of the seller and the address or description of the land.',
      'A valid ID for yourself.',
      'Ask the office if they need anything else, such as a letter or a form, before you travel.',
    ],
    pcm: [
      'Copy of di papers wey dem give you, like receipt, deed, certificate or survey plan.',
      'Any title number, plan number or file number wey dem write for di papers.',
      'Di seller full name and di address or description of di land.',
      'Your own valid ID.',
      'Ask di office if dem need any oda tin, like letter or form, before you travel go.',
    ],
  },
  'what-to-ask': {
    en: [
      'Who is recorded as the owner of this land?',
      'What kind of title is recorded, and on what date?',
      'Is any loan, dispute or restriction recorded against it?',
      'Does the survey plan match your records?',
      'Is the land in an area the government has taken or reserved?',
      'Can I have this answer in writing, with an official receipt for what I pay?',
    ],
    pcm: [
      'Who una record show as di owner of dis land?',
      'Which kind title una get for record, and which date?',
      'Any loan, dispute or restriction dey on top am?',
      'Di survey plan match una record?',
      'Di land dey inside area wey government don take or reserve?',
      'I fit get dis answer for writing, with official receipt for wetin I pay?',
    ],
  },
  'red-flags': {
    en: [
      'The seller will not let you do a search, or says there is no time for one.',
      'You are pushed to pay today, or to pay in cash without a receipt.',
      'The name on the papers is not the name of the person selling, and nobody can explain why.',
      'The seller only has photocopies and cannot show you the originals.',
      'Family land is being sold and other family members have not agreed in writing.',
      'The size or location on the papers does not match the land you were shown.',
      'Someone offers to “sort out” the search for you and asks for money without an official receipt.',
    ],
    pcm: [
      'Di seller no wan make you do search, or e talk say time no dey.',
      'Dem dey push you to pay today, or to pay cash without receipt.',
      'Di name for di paper no be di name of di person wey dey sell, and nobody fit explain why.',
      'Di seller get only photocopy and e no fit show you di original.',
      'Dem dey sell family land and oda family members never agree for writing.',
      'Di size or location for di paper no match di land wey dem show you.',
      'Person talk say e go “sort” di search for you and e dey ask for money without official receipt.',
    ],
  },
};

const unverifiedOffice = (name: Record<Lang, string>): OfficeDetails => ({
  name,
  address: null,
  phone: null,
  website: null,
  hours: null,
  fees: null,
  needsVerification: true,
  lastChecked: null,
});

const general = (id: GuideSectionId, office: OfficeDetails | null = null): GuideSection => ({
  steps: GENERAL_STEPS[id],
  office,
  needsVerification: true,
  lastChecked: null,
});

export const REGISTRY_GUIDES: readonly RegistryGuide[] = [
  {
    slug: 'cross-river',
    name: 'Cross River',
    places: ['cross river', 'calabar', 'ikom', 'ogoja', 'obudu', 'ugep'],
    sections: {
      'land-search': general('land-search', unverifiedOffice({ en: 'State land registry', pcm: 'State land registry' })),
      'survey-plan': general('survey-plan', unverifiedOffice({ en: "Surveyor-general's office", pcm: 'Surveyor-general office' })),
      'governors-consent': general('governors-consent'),
      documents: general('documents'),
      'what-to-ask': general('what-to-ask'),
      'red-flags': general('red-flags'),
    },
  },
  {
    slug: 'lagos',
    name: 'Lagos',
    places: ['lagos', 'surulere', 'ikeja', 'lekki', 'ikorodu', 'epe', 'badagry', 'yaba', 'ajah', 'ikota'],
    sections: {
      'land-search': general('land-search', unverifiedOffice({ en: 'State land registry', pcm: 'State land registry' })),
      'survey-plan': general('survey-plan', unverifiedOffice({ en: "Surveyor-general's office", pcm: 'Surveyor-general office' })),
      'governors-consent': general('governors-consent'),
      documents: general('documents'),
      'what-to-ask': general('what-to-ask'),
      'red-flags': general('red-flags'),
    },
  },
];

export function isGuideSection(value: string): value is GuideSectionId {
  return (GUIDE_SECTION_IDS as readonly string[]).includes(value);
}

export function findGuide(slug: string): RegistryGuide | null {
  return REGISTRY_GUIDES.find((guide) => guide.slug === slug.toLowerCase()) ?? null;
}

/** Works out the state from a property description such as "Ikot Ekpene Road, Calabar". */
export function guideForPlace(place: string | null): RegistryGuide | null {
  if (!place) return null;
  const words = place.toLowerCase();
  return REGISTRY_GUIDES.find((guide) => guide.places.some((name) => new RegExp(`\\b${name}\\b`).test(words))) ?? null;
}
