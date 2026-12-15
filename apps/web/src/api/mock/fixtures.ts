import { addDays, formatDay, localToday, toIso } from '../../lib/keyDates';
import type {
  AnalyzeResponse,
  ChecklistItem,
  DocType,
  ExplainResponse,
  Fields,
  Flag,
  KeyDateType,
  Lang,
  ReadQuality,
  Severity,
} from '../schemas';

interface FlagBase {
  id: string;
  severity: Severity;
  quote: string | null;
  missing: boolean;
}

interface FixtureText {
  summary: string;
  flags: Record<string, { title: string; explanation: string; whyItMatters: string }>;
  checklist: ChecklistItem[];
  /** Key date labels by id. */
  dates?: Record<string, string>;
}

interface DateBase {
  id: string;
  type: KeyDateType;
  /** Days from today, so every status can be seen on any day. Null: the date is unclear. */
  inDays: number | null;
  rawText: string;
  confidence: number;
}

export interface ResultFixture {
  docType: DocType;
  readQuality: ReadQuality;
  fields: Fields;
  /** Order here is the order "returned by the API" (deliberately not sorted). */
  flags: FlagBase[];
  /** Left out: the response has no keyDates, so the card is hidden. */
  keyDates?: DateBase[];
  text: Record<Lang, FixtureText>;
}

export const DISCLAIMER: Record<Lang, string> = {
  en: 'ReadAm gives information to help you ask better questions. It is not legal advice. Check important details with a lawyer or the land registry before you pay.',
  pcm: 'ReadAm dey give you information wey go help you ask better questions. E no be legal advice. Check di important tins with lawyer or land registry before you pay.',
};

const WITNESS_WHY = {
  en: 'A witness helps prove that both sides signed freely. If there is ever a dispute, a witnessed paper is easier to rely on.',
  pcm: 'Witness dey help show say both sides sign with dia own mind. If wahala come later, paper wey witness sign go strong pass.',
};

const dayIn = (days: number) => addDays(localToday(), days);

// The tenancy starts in 12 days and runs for two years, whatever day it is today.
const STARTS_IN = 12;
const ENDS_IN = STARTS_IN + 729;
const CLEAN_ENDS_IN = 380;

const RENT_REVIEW_QUOTE =
  "The Landlord reserves the right to review the rent payable under this Agreement at any time during the term, at the Landlord's sole discretion, and the Tenant shall pay such reviewed rent from the date stated in the Landlord's written notice, notwithstanding any advance payment already made by the Tenant for the remaining period of the term.";

export const FLAGGED_TENANCY: ResultFixture = {
  docType: 'tenancy',
  readQuality: 'good',
  fields: {
    parties: { value: 'Landlord: Mrs Adaeze Nwosu · Tenant: Tunde Bakare', confidence: 0.94 },
    property: { value: '2-bedroom flat, 14 Adeola Street, Surulere, Lagos', confidence: 0.91 },
    amount: { value: 'NGN 1,800,000 a year (NGN 3,600,000 for 2 years, paid upfront)', confidence: 0.88 },
    duration: { value: '2 years', confidence: 0.9 },
    keyDates: { value: `Starts ${formatDay(dayIn(STARTS_IN))} · Ends ${formatDay(dayIn(ENDS_IN))}`, confidence: 0.86 },
    signatures: { firstParty: true, secondParty: true, witness: false },
  },
  flags: [
    { id: 't-caution', severity: 'medium', quote: 'The caution deposit shall be refunded subject to the condition of the premises.', missing: false },
    { id: 't-rent-review', severity: 'high', quote: RENT_REVIEW_QUOTE, missing: false },
    { id: 't-repairs', severity: 'low', quote: 'The Tenant shall be responsible for all repairs to the interior of the premises.', missing: false },
    { id: 't-notice', severity: 'high', quote: null, missing: true },
    { id: 't-witness', severity: 'medium', quote: null, missing: true },
  ],
  keyDates: [
    { id: 'td-end', type: 'tenancy_end', inDays: ENDS_IN, rawText: 'for a term of two (2) years certain', confidence: 0.86 },
    { id: 'td-review', type: 'other', inDays: null, rawText: 'at any time during the term', confidence: 0.4 },
    { id: 'td-rent', type: 'rent_due', inDays: STARTS_IN, rawText: 'payable on or before the commencement date', confidence: 0.9 },
    { id: 'td-caution', type: 'payment_due', inDays: -3, rawText: 'the caution deposit shall be paid upon signing', confidence: 0.72 },
    { id: 'td-made', type: 'document_date', inDays: -10, rawText: 'THIS AGREEMENT is made', confidence: 0.93 },
    { id: 'td-faults', type: 'notice_deadline', inDays: 41, rawText: 'within 29 days of the commencement date', confidence: 0.55 },
  ],
  text: {
    en: {
      summary:
        'This is a two-year tenancy for a 2-bedroom flat in Surulere, Lagos. You would pay NGN 3,600,000 upfront for two years. The agreement lets the landlord change the rent at any time, and it does not say how much notice either side must give before the tenancy ends.',
      flags: {
        't-rent-review': {
          title: "Rent can be changed at the landlord's discretion",
          explanation: 'The landlord can raise the rent even after you have paid two years in advance.',
          whyItMatters:
            'Raising rent in the middle of a fixed term usually needs both sides to agree. A clause like this can be used to ask you for more money mid-term or to push you out. Ask for it to be removed, or limited to the renewal date.',
        },
        't-notice': {
          title: 'No notice period',
          explanation: 'The agreement does not say how much notice is needed to end the tenancy.',
          whyItMatters:
            'Without a written notice period, you could be asked to leave at short notice, or lose rent if you need to leave early. Ask that the agreement states a notice period, for example six months for a yearly tenancy.',
        },
        't-caution': {
          title: 'Caution fee refund is unclear',
          explanation: 'It does not say when or how your caution fee will be refunded.',
          whyItMatters:
            'Vague refund terms often lead to deposits being kept. Ask for a time limit for the refund and a list of what can be deducted.',
        },
        't-witness': {
          title: 'No witness signature',
          explanation: 'There is no space for a witness to sign.',
          whyItMatters: WITNESS_WHY.en,
        },
        't-repairs': {
          title: 'Tenant pays for all inside repairs',
          explanation: 'You would pay for inside repairs, including ones you did not cause.',
          whyItMatters:
            'Landlords usually handle major repairs such as roof leaks and cracks in the walls. Ask that the clause only covers damage you cause.',
        },
      },
      checklist: [
        { id: 'tc-1', text: "Ask to see the landlord's proof of ownership, or a letter of authority from the owner." },
        { id: 'tc-2', text: 'Ask for the rent review clause to be removed or limited to renewal.' },
        { id: 'tc-3', text: 'Ask for a written notice period to be added.' },
        { id: 'tc-4', text: 'Agree in writing when the caution fee will be refunded.' },
        { id: 'tc-5', text: 'Have a witness sign, and keep a signed copy for yourself.' },
        { id: 'tc-6', text: 'Pay by bank transfer and keep every receipt.' },
      ],
      dates: {
        'td-end': 'Tenancy ends',
        'td-review': 'Rent review',
        'td-rent': 'Rent for both years is due',
        'td-caution': 'Caution fee payment',
        'td-made': 'Agreement signed',
        'td-faults': 'Last day to report faults or damage that was already in the flat when you moved in',
      },
    },
    pcm: {
      summary:
        'Dis na two-year tenancy for 2-bedroom flat for Surulere, Lagos. You go pay NGN 3,600,000 at once for di two years. Di agreement allow landlord to change rent anytime wey e like, and e no talk how much notice anybody go give before di tenancy end.',
      flags: {
        't-rent-review': {
          title: 'Landlord fit change rent anytime wey e like',
          explanation: 'Landlord fit increase rent even after you don pay two years upfront.',
          whyItMatters:
            'To increase rent for middle of fixed term normally need both sides to agree. Dis kain clause fit make dem ask you for more money for middle of di term, or push you comot. Ask make dem remove am, or make e apply only when una wan renew.',
        },
        't-notice': {
          title: 'No notice period',
          explanation: 'Di agreement no talk how much notice person must give before di tenancy end.',
          whyItMatters:
            'If notice period no dey for writing, dem fit tell you make you comot sharp-sharp, or you fit lose money if you wan comot early. Ask make dem write notice period inside, like six months for yearly tenancy.',
        },
        't-caution': {
          title: 'Caution fee refund no clear',
          explanation: 'E no talk when or how dem go return your caution fee.',
          whyItMatters:
            'When refund terms no clear, plenty landlords dey hold di deposit. Ask make dem write when dem go pay am back and wetin dem fit remove from am.',
        },
        't-witness': {
          title: 'No witness signature',
          explanation: 'Space no dey for witness to sign.',
          whyItMatters: WITNESS_WHY.pcm,
        },
        't-repairs': {
          title: 'Na tenant go pay for all repairs inside house',
          explanation: 'You go pay for repairs inside di house, even di ones wey no be you cause am.',
          whyItMatters:
            'Normally, na landlord dey handle big repairs like roof wey dey leak or crack for wall. Ask make di clause cover only damage wey you cause.',
        },
      },
      checklist: [
        { id: 'tc-1', text: 'Ask make landlord show you proof say na im get di house, or letter from di owner wey allow am.' },
        { id: 'tc-2', text: 'Ask make dem remove di rent review clause, or make e apply only for renewal.' },
        { id: 'tc-3', text: 'Ask make dem write notice period put inside di agreement.' },
        { id: 'tc-4', text: 'Agree for writing when dem go return your caution fee.' },
        { id: 'tc-5', text: 'Make witness sign, and keep one signed copy for yourself.' },
        { id: 'tc-6', text: 'Pay through bank transfer and keep every receipt.' },
      ],
      dates: {
        'td-end': 'Di tenancy go end',
        'td-review': 'Rent review',
        'td-rent': 'Time to pay rent for di two years',
        'td-caution': 'Caution fee payment',
        'td-made': 'Di day dem sign di agreement',
        'td-faults': 'Last day to report any damage wey don dey di flat before you pack enter',
      },
    },
  },
};

export const FLAGGED_SALE: ResultFixture = {
  docType: 'sale',
  readQuality: 'good',
  fields: {
    parties: { value: 'Seller: Mr E. Okon · Buyer: Emeka Bassey', confidence: 0.92 },
    property: { value: 'Plot, Ikot Ekpene Road, Calabar', confidence: 0.81 },
    amount: { value: 'NGN 4,500,000 (NGN 2,000,000 paid)', confidence: 0.9 },
    duration: { value: null, confidence: 0 },
    keyDates: { value: null, confidence: 0 },
    signatures: { firstParty: true, secondParty: true, witness: false },
  },
  flags: [
    { id: 'S-SELLER-CAPACITY', severity: 'high', quote: 'signed on behalf of the Okon family', missing: false },
    { id: 's-boundaries', severity: 'high', quote: 'plot near the main road', missing: false },
    { id: 'S-TITLE-NOT-REFERENCED', severity: 'high', quote: null, missing: true },
    { id: 's-witness', severity: 'medium', quote: null, missing: true },
  ],
  text: {
    en: {
      summary:
        'This receipt records the sale of a plot on Ikot Ekpene Road, Calabar, from Mr E. Okon to Emeka Bassey for NGN 4,500,000. NGN 2,000,000 has been paid. The seller signs for his family, but nothing shows he has the right to sell, and the plot is not clearly described.',
      flags: {
        'S-SELLER-CAPACITY': {
          title: 'Seller signs as a family representative',
          explanation: "No document shows the seller's authority to sell.",
          whyItMatters:
            'Family land usually needs the consent of the family head and principal members. If the seller had no authority, other family members can challenge the sale and you could lose both the land and your money.',
        },
        's-boundaries': {
          title: 'Boundaries are vague',
          explanation: 'The plot has no size or boundary description.',
          whyItMatters:
            'Without measurements, beacon numbers or a survey plan, it is hard to prove which land you bought. This is a common cause of land disputes and double sales.',
        },
        'S-TITLE-NOT-REFERENCED': {
          title: 'No title document mentioned',
          explanation: 'The receipt does not mention a C of O, deed or any other title document.',
          whyItMatters:
            'A title document shows who legally owns the land. Without one, you cannot confirm the seller owns what they are selling, and registering your purchase will be difficult.',
        },
        's-witness': {
          title: 'No witness signature',
          explanation: 'No witness signed the receipt.',
          whyItMatters: WITNESS_WHY.en,
        },
      },
      checklist: [
        { id: 'sc-1', text: 'Ask the seller for the original title document.' },
        { id: 'sc-2', text: 'Do an official search at the state land registry.' },
        { id: 'sc-3', text: "Confirm the survey plan with the state surveyor-general's office." },
        { id: 'sc-4', text: "Ask for the seller's ID and past receipts." },
        { id: 'sc-5', text: 'Do not pay the balance until these checks are done.' },
      ],
    },
    pcm: {
      summary:
        'Dis receipt show say Mr E. Okon sell one plot for Ikot Ekpene Road, Calabar, give Emeka Bassey for NGN 4,500,000. Dem don pay NGN 2,000,000. Di seller sign for im family, but nothing show say e get right to sell, and dem no describe di plot well.',
      flags: {
        'S-SELLER-CAPACITY': {
          title: 'Seller sign as family representative',
          explanation: 'No document show say di seller get right to sell.',
          whyItMatters:
            'To sell family land normally need agreement from di family head and di main family members. If di seller no get dat right, oda family members fit challenge di sale, and you fit lose both di land and your money.',
        },
        's-boundaries': {
          title: 'Boundary no clear',
          explanation: 'Dem no write di size or boundary of di plot.',
          whyItMatters:
            'If measurement, beacon number or survey plan no dey, e go hard to prove which land you buy. Na dis kain tin dey cause land wahala and double sale.',
        },
        'S-TITLE-NOT-REFERENCED': {
          title: 'Dem no mention any title document',
          explanation: 'Di receipt no mention C of O, deed or any oda title document.',
          whyItMatters:
            'Title document na wetin show who really get di land. If e no dey, you no fit confirm say na di seller get wetin e dey sell, and to register di land go hard.',
        },
        's-witness': {
          title: 'No witness signature',
          explanation: 'No witness sign di receipt.',
          whyItMatters: WITNESS_WHY.pcm,
        },
      },
      checklist: [
        { id: 'sc-1', text: 'Ask di seller for di original title document.' },
        { id: 'sc-2', text: 'Do official search for di state land registry.' },
        { id: 'sc-3', text: 'Confirm di survey plan for di state surveyor-general office.' },
        { id: 'sc-4', text: 'Ask for di seller ID and di old receipts.' },
        { id: 'sc-5', text: 'No pay di balance until you don do all dis checks.' },
      ],
    },
  },
};

export const CLEAN_TENANCY: ResultFixture = {
  docType: 'tenancy',
  readQuality: 'good',
  fields: {
    parties: { value: 'Landlord: Mr Ibrahim Musa · Tenant: Ngozi Eze', confidence: 0.96 },
    property: { value: 'Mini flat, 7 Ahmadu Bello Way, Kaduna', confidence: 0.93 },
    amount: { value: 'NGN 650,000 a year', confidence: 0.95 },
    duration: { value: '1 year', confidence: 0.95 },
    keyDates: { value: `Ends ${formatDay(dayIn(CLEAN_ENDS_IN))} · 3 months notice`, confidence: 0.9 },
    signatures: { firstParty: true, secondParty: true, witness: true },
  },
  flags: [
    { id: 'c-service', severity: 'low', quote: 'The Tenant shall contribute to the maintenance of common areas.', missing: false },
    { id: 'c-renewal', severity: 'low', quote: 'This tenancy may be renewed by mutual agreement of both parties.', missing: false },
  ],
  keyDates: [{ id: 'cd-end', type: 'tenancy_end', inDays: CLEAN_ENDS_IN, rawText: 'for a term of one (1) year', confidence: 0.9 }],
  text: {
    en: {
      summary:
        'This is a one-year tenancy for a mini flat in Kaduna at NGN 650,000 a year. It names both parties, sets a three-month notice period, and is signed by both sides and a witness. We found only minor points to confirm.',
      flags: {
        'c-service': {
          title: 'Service charge amount not stated',
          explanation: 'The clause does not say how much the service charge is.',
          whyItMatters: 'Ask for the yearly amount in writing so you are not surprised later.',
        },
        'c-renewal': {
          title: 'Renewal terms are general',
          explanation: 'It does not say how the rent will be set when you renew.',
          whyItMatters: 'Ask how any increase at renewal will be decided, so you can plan ahead.',
        },
      },
      checklist: [
        { id: 'cc-1', text: "Confirm the landlord owns the flat or has the owner's written permission." },
        { id: 'cc-2', text: 'Ask for the service charge amount in writing.' },
        { id: 'cc-3', text: 'Inspect the flat and write down any damage before you move in.' },
        { id: 'cc-4', text: 'Pay by bank transfer and keep every receipt.' },
      ],
      dates: { 'cd-end': 'Tenancy ends' },
    },
    pcm: {
      summary:
        'Dis na one-year tenancy for mini flat for Kaduna, NGN 650,000 every year. E write di names of both sides, e get three-month notice period, and both sides plus one witness don sign am. Na only small small tins we see wey you suppose confirm.',
      flags: {
        'c-service': {
          title: 'Dem no write how much service charge be',
          explanation: 'Di clause no talk how much di service charge go be.',
          whyItMatters: 'Ask make dem write di yearly amount down, so e no go shock you later.',
        },
        'c-renewal': {
          title: 'Renewal terms no too clear',
          explanation: 'E no talk how dem go take set di rent when you wan renew.',
          whyItMatters: 'Ask how dem go take decide any increase for renewal, so you fit plan ahead.',
        },
      },
      checklist: [
        { id: 'cc-1', text: 'Confirm say na di landlord get di flat, or e get written permission from di owner.' },
        { id: 'cc-2', text: 'Ask make dem write di service charge amount down.' },
        { id: 'cc-3', text: 'Check di flat well and write down any damage before you pack enter.' },
        { id: 'cc-4', text: 'Pay through bank transfer and keep every receipt.' },
      ],
      dates: { 'cd-end': 'Di tenancy go end' },
    },
  },
};

export const PARTIAL_TENANCY: ResultFixture = {
  docType: 'tenancy',
  readQuality: 'poor',
  fields: {
    parties: { value: 'Landlord: Alhaji S. Bello', confidence: 0.52 },
    property: { value: null, confidence: 0 },
    amount: { value: null, confidence: 0 },
    duration: { value: null, confidence: 0 },
    keyDates: { value: null, confidence: 0 },
    signatures: { firstParty: true, secondParty: null, witness: null },
  },
  flags: [
    { id: 'p-margin', severity: 'low', quote: 'balance to be paid later', missing: false },
    { id: 'p-amount', severity: 'high', quote: null, missing: true },
    { id: 'p-tenant-sign', severity: 'medium', quote: null, missing: true },
  ],
  keyDates: [
    { id: 'pd-start', type: 'other', inDays: null, rawText: '1st … 20…', confidence: 0.2 },
    { id: 'pd-balance', type: 'payment_due', inDays: null, rawText: 'balance to be paid later', confidence: 0.5 },
  ],
  text: {
    en: {
      summary:
        'Parts of this paper were hard to read. It looks like a tenancy with Alhaji S. Bello as landlord, but we could not clearly read the property, rent, duration or dates.',
      flags: {
        'p-amount': {
          title: 'Rent amount could not be found',
          explanation: 'We could not find a clear rent amount on this paper.',
          whyItMatters: 'Never pay without a written rent amount that both sides have signed.',
        },
        'p-tenant-sign': {
          title: 'Tenant signature not visible',
          explanation: "We could not see the tenant's or a witness's signature.",
          whyItMatters: 'An unsigned agreement is hard to rely on if there is a dispute later.',
        },
        'p-margin': {
          title: 'Handwritten note in the margin',
          explanation: 'A handwritten note mentions a balance, but not how much or when.',
          whyItMatters: 'Handwritten changes can be disputed. Ask for any change to be typed in and signed by both sides.',
        },
      },
      checklist: [
        { id: 'pc-1', text: 'Compare every detail here against your original paper.' },
        { id: 'pc-2', text: 'Ask the landlord for a clearer, typed copy.' },
        { id: 'pc-3', text: 'Confirm the rent, start date and duration in writing.' },
      ],
      dates: { 'pd-start': 'Start of the tenancy', 'pd-balance': 'Balance payment' },
    },
    pcm: {
      summary:
        'Some parts of dis paper hard to read. E be like tenancy wey Alhaji S. Bello be landlord, but we no fit read di property, rent, how long e go last, or di dates well.',
      flags: {
        'p-amount': {
          title: 'We no see di rent amount',
          explanation: 'We no fit find clear rent amount for dis paper.',
          whyItMatters: 'No pay any money if rent amount no dey for writing wey both sides sign.',
        },
        'p-tenant-sign': {
          title: 'Tenant signature no show',
          explanation: 'We no fit see tenant signature or witness signature.',
          whyItMatters: 'Agreement wey dem no sign go hard to use if wahala come later.',
        },
        'p-margin': {
          title: 'Handwritten note for di side of di paper',
          explanation: 'One handwritten note talk about balance, but e no talk how much or when.',
          whyItMatters: 'People fit argue about handwritten changes. Ask make dem type any change inside and both sides sign am.',
        },
      },
      checklist: [
        { id: 'pc-1', text: 'Compare everything here with your original paper.' },
        { id: 'pc-2', text: 'Ask landlord for clearer copy wey dem type.' },
        { id: 'pc-3', text: 'Confirm di rent, di start date and how long e go last for writing.' },
      ],
      dates: { 'pd-start': 'When di tenancy start', 'pd-balance': 'Balance payment' },
    },
  },
};

export function buildExplanation(fixture: ResultFixture, lang: Lang): ExplainResponse {
  const text = fixture.text[lang];
  return {
    summary: text.summary,
    flags: fixture.flags.map((f) => {
      const t = text.flags[f.id];
      return {
        id: f.id,
        title: t?.title ?? f.id,
        explanation: t?.explanation ?? '',
        ...(t?.whyItMatters ? { whyItMatters: t.whyItMatters } : {}),
      };
    }),
    checklist: text.checklist,
    ...(fixture.keyDates ? { keyDates: fixture.keyDates.map(({ id }) => ({ id, label: text.dates?.[id] ?? id })) } : {}),
  };
}

export function buildAnalyzeResponse(fixture: ResultFixture, lang: Lang, requestId: string): AnalyzeResponse {
  const text = fixture.text[lang];
  const flags: Flag[] = fixture.flags.map((f) => {
    const t = text.flags[f.id];
    return {
      ...f,
      title: t?.title ?? f.id,
      explanation: t?.explanation ?? '',
      ...(t?.whyItMatters ? { whyItMatters: t.whyItMatters } : {}),
    };
  });
  return {
    requestId,
    docType: fixture.docType,
    lang,
    readQuality: fixture.readQuality,
    fields: fixture.fields,
    summary: text.summary,
    flags,
    checklist: text.checklist,
    ...(fixture.keyDates
      ? {
          keyDates: fixture.keyDates.map(({ inDays, ...date }) => ({
            ...date,
            label: text.dates?.[date.id] ?? date.id,
            date: inDays === null ? null : toIso(dayIn(inDays)),
          })),
        }
      : {}),
    disclaimer: DISCLAIMER[lang],
  };
}

export function withoutFlags(fixture: ResultFixture): ResultFixture {
  return { ...fixture, flags: [] };
}

/** Keeps only one of the high flags, for risk levels that depend on a single one. */
export function withOneHighFlag(fixture: ResultFixture, id: string): ResultFixture {
  return { ...fixture, flags: fixture.flags.filter((flag) => flag.severity !== 'high' || flag.id === id) };
}

export function withoutDates(fixture: ResultFixture): ResultFixture {
  return { ...fixture, keyDates: [] };
}

export function withoutChecklist(fixture: ResultFixture): ResultFixture {
  return {
    ...fixture,
    text: {
      en: { ...fixture.text.en, checklist: [] },
      pcm: { ...fixture.text.pcm, checklist: [] },
    },
  };
}
