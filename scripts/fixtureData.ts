import { ERRORS, MESSAGES, errorBody, type ErrorCode, type Lang } from '../src/errors.js';
import { postValidate, type ExplainInput } from '../src/pipeline/explain.js';
import { buildChecklist, REGISTRY_LINE } from '../src/rules/checklists.js';
import { evaluate } from '../src/rules/engine.js';
import { flagCopy } from '../src/rules/flagCopy.js';
import {
  AnalyzeResponse,
  DISCLAIMER,
  ExplainResponse,
  toSaleResponseFields,
  toTenancyResponseFields,
} from '../src/schemas/contract.js';
import {
  cleanTenancyFields,
  partialTenancyFields,
  sampleATenancyFields,
  sampleCSaleFields,
} from '../tests/samples.js';

/**
 * Builds every file in fixtures/ from the same samples, rule engine and contract schemas the API
 * uses, so mock and live responses cannot drift. Only the explanation copy is hand-written here.
 * `npm run fixtures` writes the files; tests/fixtures.test.ts fails if they are out of date.
 */

type Copy = { summary: string; flags: Record<string, { title: string; explanation: string }> };

// ---- English copy: the static flag copy, phrased the way the explain step returns it ----
const enFlag = (id: string) => {
  const c = flagCopy[id];
  if (!c) throw new Error(`no copy for ${id}`);
  return { title: c.title, explanation: `${c.explanation} Ask: "${c.question}"` };
};

// ---- Pidgin copy (have a native speaker review before the demo) ----
const pcmFlags: Record<string, { title: string; explanation: string }> = {
  'T-RENT-DISCRETION': {
    title: 'Landlord fit raise rent anyhow',
    explanation:
      'Dis clause allow landlord change di rent anytime wey e like, without asking you. Dis kind thing dey cause wahala between landlord and tenant. Ask am: "How often una go review di rent, by how much, and fit we write am down?"',
  },
  'T-NOTICE-MISSING': {
    title: 'Notice period no dey',
    explanation:
      'Di agreement no talk how much notice each side go give before di tenancy end. Dem fit tell you make you comot with small warning. Ask am: "How many months notice we go give each other, and fit we write am inside di agreement?"',
  },
  'T-DURATION-MISSING': {
    title: 'Start date or how long e go last no clear',
    explanation:
      'Di agreement no clearly talk when di tenancy start or how long e go last, so e no clear when rent go due again or when e go end. Ask am: "When di tenancy go start, how long e go last, and fit we write am down?"',
  },
  'T-REPAIRS-UNCLEAR': {
    title: 'E no talk who go pay for repairs',
    explanation:
      'Di agreement no talk who go pay when something spoil for di house. Repair money dey cause quarrel between landlord and tenant. Ask am: "Who go pay for repairs, and fit we write am inside di agreement?"',
  },
  'T-DATE-MISSING': {
    title: 'Agreement no get date',
    explanation:
      'Di agreement no show di date wey una make am. Date matter to know when rent and notice start. Ask am: "Fit we write di date for di agreement when we sign am?"',
  },
  'S-SELLER-CAPACITY': {
    title: 'Seller dey sell for another person, no proof',
    explanation:
      'Di seller sign as family representative, but di paper no mention any document wey show say di family give am power to sell. Dis kind thing dey cause plenty land wahala, especially for family land. Ask am: "Abeg, fit you show me di paper wey di family sign wey give you power to sell dis land?"',
  },
  'S-PROPERTY-VAGUE': {
    title: 'Di land boundary no clear',
    explanation:
      'Di paper only talk say di land dey near stream and bush path. E no get beacon number or measurement. Boundary wey no clear dey cause wahala with neighbours and other buyers. Ask am: "Fit we write di boundary and beacon numbers as e dey for di survey plan?"',
  },
  'S-TITLE-NOT-REFERENCED': {
    title: 'No title paper or survey plan',
    explanation:
      'Di paper no mention any title document, registration number or survey plan number. Na dis papers go help you check say na di seller get di land. Ask am: "Which title document and survey plan number cover dis land, and fit I see di original?"',
  },
};

const pcmChecklist: Record<string, string> = {
  'Ask for a written notice clause before you sign.': 'Ask for notice clause wey dem write down before you sign.',
  'Ask for the rent-review clause to say how often and by how much the rent can change.':
    'Ask make di rent-review clause talk how often and by how much dem fit change di rent.',
  "Ask for the landlord's proof of ownership or authority to let the property.":
    'Ask landlord to show proof say na im get di house, or say dem give am power to rent am out.',
  'Get the notice and rent-review terms in writing.': 'Make sure say di notice and rent-review terms dey written down.',
  'Get a receipt for every payment you make.': 'Collect receipt for every money wey you pay.',
  'Photograph the signed agreement and keep one original copy.': 'Snap di signed agreement and keep one original copy.',
  'Ask to see the document that authorises the seller to sell, such as a family resolution signed by the family head and principal members, or a power of attorney.':
    'Ask to see di paper wey give di seller power to sell, like family resolution wey family head and di main family members sign, or power of attorney.',
  'Ask for the plot size and boundaries to be written exactly as they appear on the survey plan.':
    'Ask make dem write di plot size and boundary exactly as e dey for di survey plan.',
  'Ask the seller for the original title document.': 'Ask di seller for di original title document.',
  'Do an official search at the state land registry to confirm who owns the land.':
    'Do official search for di state land registry to confirm who get di land.',
  "Confirm the survey plan with the state surveyor-general's office.":
    "Confirm di survey plan for di state surveyor-general's office.",
  "Ask for the seller's ID and receipts from past sales of the land.":
    'Ask for di seller ID card and di receipts from when dem don sell di land before.',
  "Confirm whether governor's consent is needed for this transfer and who will apply for it.":
    "Confirm whether dis transfer need governor's consent, and who go apply for am.",
  'Do not pay the balance until these checks are done.': 'No pay di balance until you don do all dis checks.',
  [REGISTRY_LINE]: 'Wetin dem need no be di same for every state, so confirm with your state land registry.',
};

type Scenario = {
  name: string;
  input: Omit<ExplainInput, 'lang'>;
  readQuality: 'good' | 'poor';
  summary: Record<Lang, string>;
};

function tenancyInput(fields: ReturnType<typeof cleanTenancyFields>): Omit<ExplainInput, 'lang'> {
  const flags = evaluate('tenancy', fields);
  return { docType: 'tenancy', fields: toTenancyResponseFields(fields), flags, checklist: buildChecklist('tenancy', flags.map((f) => f.id)) };
}

const saleFlags = evaluate('sale', sampleCSaleFields());

const scenarios: Scenario[] = [
  {
    name: 'flagged-tenancy',
    input: tenancyInput(sampleATenancyFields()),
    readQuality: 'good',
    summary: {
      en: 'You are renting a 2-bedroom flat at 14 Ikot Ekpene Rd, Calabar from Mr A. Okon for NGN 600,000 per year. The tenancy is for 1 year, starting 1st January 2027. There are 2 high-priority points to check before you sign.',
      pcm: 'You wan rent 2-bedroom flat for 14 Ikot Ekpene Rd, Calabar from Mr A. Okon for NGN 600,000 per year. Di tenancy na for 1 year, e go start 1st January 2027. Two serious things dey wey you suppose check before you sign.',
    },
  },
  {
    name: 'flagged-sale',
    input: {
      docType: 'sale',
      fields: toSaleResponseFields(sampleCSaleFields()),
      flags: saleFlags,
      checklist: buildChecklist('sale', saleFlags.map((f) => f.id)),
    },
    readQuality: 'good',
    summary: {
      en: 'This is a receipt of sale for one plot (100ft by 50ft) at Ikot Ansa, Calabar Municipality. Chief Okon Edet, signing as family representative, received N3,000,000 from Emeka Nwosu. There are 3 high-priority points to check before you pay any more money.',
      pcm: 'Dis na receipt for one plot (100ft by 50ft) for Ikot Ansa, Calabar Municipality. Chief Okon Edet, wey sign as family representative, collect N3,000,000 from Emeka Nwosu. Three serious things dey wey you suppose check before you pay any other money.',
    },
  },
  {
    name: 'clean-tenancy',
    input: tenancyInput(cleanTenancyFields()),
    readQuality: 'good',
    summary: {
      en: "You are renting Flat 3, 22 Marian Road, Calabar from Mrs Grace Udo for N450,000 per annum. The tenancy is for one (1) year, starting 1st February 2027, and either side must give three (3) months' notice. We did not find any major red flags. Still read every clause before you sign.",
      pcm: "You wan rent Flat 3, 22 Marian Road, Calabar from Mrs Grace Udo for N450,000 per annum. Di tenancy na for one (1) year, e go start 1st February 2027, and each side go give three (3) months' notice. We no see any big red flag. But still read every clause before you sign.",
    },
  },
  {
    name: 'partial',
    input: tenancyInput(partialTenancyFields()),
    readQuality: 'poor',
    summary: {
      en: 'This looks like a tenancy agreement between Mr Etim Bassey and Ini Okon for Room 4, 9 Atimbo Road, Calabar, at N180,000 per annum. Parts of the photo were hard to read, so some details were not found. There are 4 points to check before you sign.',
      pcm: 'Dis one resemble tenancy agreement between Mr Etim Bassey and Ini Okon for Room 4, 9 Atimbo Road, Calabar, for N180,000 per annum. Some part of di picture no clear, so we no see some details. Four things dey wey you suppose check before you sign.',
    },
  },
];

function copyFor(scenario: Scenario, lang: Lang): Copy {
  const flags: Copy['flags'] = {};
  for (const f of scenario.input.flags) {
    const c = lang === 'en' ? enFlag(f.id) : pcmFlags[f.id];
    if (!c) throw new Error(`missing ${lang} copy for ${f.id}`);
    flags[f.id] = c;
  }
  return { summary: scenario.summary[lang], flags };
}

export function buildFixtures(): Map<string, unknown> {
  const files = new Map<string, unknown>();

  for (const scenario of scenarios) {
    for (const lang of ['en', 'pcm'] as const) {
      const copy = copyFor(scenario, lang);
      const flags = scenario.input.flags.map((f) => ({
        id: f.id,
        severity: f.severity,
        title: copy.flags[f.id]!.title,
        explanation: copy.flags[f.id]!.explanation,
        quote: f.quote,
        missing: f.missing,
      }));
      const checklist = scenario.input.checklist.map((c) => {
        const text = lang === 'en' ? c.text : pcmChecklist[c.text];
        if (!text) throw new Error(`missing pcm checklist copy for "${c.text}"`);
        return { id: c.id, text };
      });

      // The same post-validation the live explain step applies.
      const problem = postValidate(
        { summary: copy.summary, flags: flags.map(({ id, title, explanation }) => ({ id, title, explanation })), checklist },
        { ...scenario.input, lang } as ExplainInput,
      );
      if (problem) throw new Error(`${scenario.name}.${lang}: ${problem}`);

      const requestId = `mock-${scenario.name}`;
      const suffix = lang === 'en' ? '' : '.pcm';
      const analyze = AnalyzeResponse.parse({
        requestId,
        docType: scenario.input.docType,
        lang,
        readQuality: scenario.readQuality,
        fields: scenario.input.fields,
        summary: copy.summary,
        flags,
        checklist,
        disclaimer: DISCLAIMER,
      });
      files.set(`${scenario.name}${suffix}.json`, analyze);
      files.set(
        `explain/${scenario.name}${suffix}.json`,
        ExplainResponse.parse({ requestId, lang, summary: copy.summary, flags, checklist }),
      );
    }
  }

  // One fixture per error code, each with a Pidgin variant.
  const withRequestId = (code: ErrorCode) => code !== 'RATE_LIMITED' && code !== 'NOT_FOUND';
  for (const code of Object.keys(ERRORS) as ErrorCode[]) {
    for (const lang of ['en', 'pcm'] as const) {
      const suffix = lang === 'en' ? '' : '.pcm';
      files.set(
        `errors/${code}${suffix}.json`,
        errorBody(code, lang, withRequestId(code) ? 'mock-request' : undefined),
      );
    }
  }
  for (const lang of ['en', 'pcm'] as const) {
    files.set(
      `errors/FILE_TOO_LARGE-pages${lang === 'en' ? '' : '.pcm'}.json`,
      errorBody('FILE_TOO_LARGE', lang, 'mock-request', MESSAGES.tooManyPages),
    );
  }

  return files;
}

/** HTTP status for each error fixture, for the frontend mock server. */
export const errorStatuses = Object.fromEntries(Object.entries(ERRORS).map(([code, def]) => [code, def.status]));
