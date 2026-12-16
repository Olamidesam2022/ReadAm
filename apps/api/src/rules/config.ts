/**
 * Rule engine configuration. Every threshold and phrase list lives here, never inside a rule,
 * so the team can tune rules without touching rule code or model prompts (PRD section 9).
 * All phrase matching is case-insensitive.
 */
export const rulesConfig = {
  /** A field whose confidence is below this is treated as missing. */
  minConfidence: 0.4,

  /** T-NOTICE-SHORT fires when a yearly tenancy's notice is shorter than this many days. */
  minNoticeDaysYearly: 30,

  /** T-RENT-DISCRETION: wording that lets the landlord change rent alone. */
  rentDiscretionPhrases: [
    'from time to time',
    'at the discretion of the landlord',
    "at the landlord's discretion",
    'at the landlords discretion',
    'may be increased',
    'as the landlord may determine',
    'as the landlord deems fit',
    'reviewed by the landlord',
    'subject to review by the landlord',
    'may increase',
    'may review',
    'may revise',
    'at any time',
    'reserves the right',
  ],
  /** Wording showing a rent change needs both parties, which stops T-RENT-DISCRETION firing. */
  rentReviewMutualPhrases: ['mutual', 'by agreement', 'agreed by both', 'both parties', 'with the consent of the tenant'],

  /** Signs that a tenancy is yearly (for T-NOTICE-SHORT). Matched against rent frequency and duration. */
  yearlyPhrases: ['year', 'annum', 'annual', 'p.a', '12 months', 'twelve months', 'twelve (12) months'],

  /**
   * T-PROPERTY-VAGUE: a property description is specific if it contains a digit (room counts such as
   * "2-bedroom" excluded) or one of these words. "Flat", "unit" and "apartment" alone say what, not where.
   */
  addressHints: [
    'street', 'st.', 'road', 'rd', 'avenue', 'ave', 'close', 'crescent', 'lane', 'way', 'drive', 'estate',
    'block', 'plot', 'no.', 'layout', 'junction',
  ],

  /** T-DEPOSIT-UNCLEAR: a deposit clause is clear if it has a word starting with any of these stems. */
  depositRefundPhrases: ['refund', 'return', 'repay', 'reimburs', 'forfeit', 'deduct', 'non-refundable'],

  /**
   * T-ADVANCE-EXCESSIVE: rent demanded upfront beyond this many days (one year, with a day of slack).
   * Checked December 2026: the Lagos State Tenancy Law 2011 limits rent demanded from a new tenant to
   * one year in advance (the sitting-tenant limit is reported as 6 months). A 2025 replacement bill
   * would keep one year for new tenants, but its status was unclear. The Law does not apply in every
   * Lagos area or in other states, so the copy only says "some states, such as Lagos, set limits".
   */
  maxAdvanceDays: 366,

  /** T-DEPOSIT-NONREFUNDABLE: the deposit is kept, or may be used for anything. Matched at word starts. */
  depositNonRefundablePhrases: [
    'non-refundable', 'non refundable', 'nonrefundable', 'not refundable', 'shall not be refunded', 'will not be refunded',
    'not be refunded', 'no refund', 'shall not be returned', 'will not be returned', 'forfeit', 'for any purpose',
    'any other purpose', 'as the landlord deems fit', 'as the landlord may deem fit', "at the landlord's discretion",
    'at the discretion of the landlord', 'as the landlord pleases',
  ],

  /** T-REPAIRS-STRUCTURAL: major repairs or pre-existing defects, matched at word starts within one sentence. */
  structuralRepairStems: [
    'structur', 'major repair', 'all repairs', 'repairs whatsoever', 'any repair', 'roof', 'foundation', 'wall',
    'pillar', 'beam', 'soakaway', 'septic', 'borehole', 'wiring', 'plumbing', 'external', 'existing defect',
    'pre-existing', 'preexisting', 'present condition', 'as is', 'as-is', 'defects found', 'previous damage',
  ],
  /** Words that name the tenant (or the landlord) inside a clause. */
  tenantWords: ['tenant', 'lessee', 'occupant'],
  landlordWords: ['landlord', 'lessor', 'owner'],

  /**
   * T-FEES-EXCESSIVE: any single fee above this share of the yearly rent, in percent. LASRERA's stated
   * position (2025) is 10% of annual rent for agency fees and for legal or agreement fees.
   */
  maxFeePercent: 10,
  /** T-FEES-EXCESSIVE: all fees together above this share of the yearly rent, in percent. */
  maxTotalFeesPercent: 20,
  /** T-FEES-EXCESSIVE: extra charges on top of the usual agency and legal fees. Matched at word starts. */
  extraLevyStems: [
    'levy', 'levies', 'development fee', 'omonile', 'land owners', 'landowners', 'community fee', 'inspection fee',
    'form fee', 'commitment fee', 'processing fee', 'settlement fee', 'damages fee', 'consultation fee',
  ],

  /** T-NO-RECEIPT: cash payment wording, and wording that says no receipt is given. */
  cashPhrases: ['cash', 'by hand', 'hand to hand', 'physical money'],
  noReceiptPatterns: [
    String.raw`\bno\s+receipts?\b`,
    String.raw`\bwithout\s+(?:a\s+|any\s+)?receipts?\b`,
    String.raw`\breceipts?\s+(?:shall|will|need|must)\s+not\b`,
    String.raw`\bnot\s+(?:be\s+)?(?:issued|given|entitled\s+to)\s+(?:a\s+|any\s+)?receipts?\b`,
    String.raw`\breceipts?\s+(?:is|are)\s+not\s+(?:required|necessary|needed)\b`,
  ],

  /** T-ENTRY-NO-NOTICE: entry wording. "without notice" fires; "at any time" fires unless notice is required. */
  entryNoNoticePhrases: [
    'without notice', 'without prior notice', 'without any notice', 'without giving notice', 'without informing',
    'without the consent', 'without permission', 'no notice', 'unannounced',
  ],
  entryAnyTimePhrases: ['at any time', 'any time', 'anytime', 'whenever', 'at all times', 'day or night', 'any hour'],
  entryNoticeWords: ['notice', 'appointment', 'consent', 'permission', 'reasonable time', 'informing', 'agreed time', 'emergency'],

  /** T-TERMINATION-FORFEIT: early termination with no refund of rent already paid. */
  noRefundPhrases: [
    'without refund', 'without any refund', 'no refund', 'not be refunded', 'not entitled to any refund',
    'not entitled to a refund', 'shall not be refunded', 'will not be refunded', 'forfeit the rent', 'forfeits the rent',
    'rent paid shall be forfeited', 'rent shall be forfeited', 'forfeit all rent', 'forfeiture of rent', 'non-refundable',
  ],
  anyTimeTerminationPhrases: [
    'at any time', 'for any reason', 'at will', 'without cause', 'without reason', 'without giving reason',
    "at the landlord's discretion", 'at the discretion of the landlord', 'as the landlord deems fit',
  ],

  /** T-NOTICE-UNEQUAL: one side's notice is at least this many times the other's, and this many days longer. */
  noticeUnequalRatio: 2,
  noticeUnequalMinDiffDays: 30,

  /** T-AUTO-RENEW: automatic renewal wording, and wording that leaves the new rent to the landlord. */
  autoRenewPhrases: [
    'automatically', 'automatic renewal', 'auto-renew', 'auto renew', 'deemed renewed', 'deemed to have renewed',
    'deemed to have been renewed', 'shall be renewed', 'renews itself', 'continue from year to year',
  ],
  landlordRentPhrases: [
    'prevailing rent', 'rent as the landlord', 'rent to be determined by the landlord', 'rent fixed by the landlord',
    'such rent as', 'new rent', 'current market rent', 'rent applicable at the time', 'rent stated by the landlord',
  ],

  /** T-RIGHTS-WAIVED: a sentence with a give-up word and a court word, or the landlord's decision being final. */
  waiverPattern: String.raw`\b(waive[sd]?|waiver|give[s]?\s+up|surrender[s]?|shall\s+not|will\s+not|cannot|can\s+not|must\s+not|not\s+to|no\s+right|not\s+entitled|forfeit[s]?\s+(?:the|any|all)\s+right)\b`,
  courtPattern: String.raw`\b(court[s]?|tribunal[s]?|legal\s+action|sue|suit|litigat\w*|proceedings|legal\s+redress|redress|petition|police|rent\s+control|lawyer)\b`,
  landlordFinalPattern: String.raw`\b(landlord|lessor|owner)'?s?\b[^.;]*\b(decision|word|ruling)\b[^.;]*\b(final|conclusive|binding)\b`,

  /** T-RESTRICTIONS-UNUSUAL: a prohibition and a personal-life word in the same sentence, or a curfew. */
  prohibitionPattern: String.raw`\b(no|not|never|forbidden|prohibited|banned|disallowed|restricted)\b`,
  personalLifePattern: String.raw`\b(visitor\w*|guest\w*|cook\w*|overnight|sleep\s*over|friend\w*|spouse\w*|wife|wives|husband\w*|boyfriend\w*|girlfriend\w*|partner\w*|child\w*|kids?|pregnan\w*|marri\w*|relative\w*|worship\w*|pray\w*|church\w*|mosque\w*|phone\s+calls?|music|party|parties)\b`,
  curfewPattern: String.raw`\b(curfew|gate\s+(?:is|will\s+be|shall\s+be)\s+(?:locked|closed)|(?:return|come\s+back|be\s+in(?:doors)?)\s+(?:before|by|not\s+later\s+than)\s+\d)`,

  /** T-PRIOR-BILLS: bill words, and words showing the bills are from before this tenancy. */
  priorWordsPattern: String.raw`\b(previous|former|outgoing|past|prior|existing|earlier|backlog|inherited|old|preceding|before\s+(?:the\s+)?(?:tenant|commencement|moving|taking\s+possession|occupation))\b`,
  billWordsPattern: String.raw`\b(bills?|electric\w*|nepa|phcn|light|water|waste|psp|lawma|debts?|arrears?|meter|levy|levies|dues|charges?|tariff)\b`,

  /** T-CONTRADICTION: rent demanded in advance is longer than the tenancy itself, by more than this. */
  contradictionSlackDays: 15,

  /** T-PROPERTY-VAGUE: digits that describe the flat, not where it is ("2-bedroom"), are ignored. */
  roomCountPattern: String.raw`\b\d+\s*-?\s*(bed(?:room)?s?|rooms?|storey|story|floors?|bath(?:room)?s?|toilets?)\b`,

  /** S-SURVEY-PLAN-MISSING: text that shows a survey plan is referenced ("survey beacons" alone is not). */
  surveyPlanStems: ['survey plan', 'plan no', 'plan number', 's.p. no', 'sp no', 'surveyed under', 'registered survey'],

  /** S-PAYMENT-NOT-ITEMISED: one sum that covers several things without a breakdown. */
  lumpSumPhrases: [
    'inclusive of', 'all inclusive', 'all-inclusive', 'including all', 'and other charges', 'and other fees',
    'other fees', 'other charges', 'all fees', 'lump sum', 'everything inclusive', 'all charges', 'and documentation',
  ],

  /** S-SELLER-CAPACITY: the seller acts for someone else. */
  sellerCapacityPhrases: [
    'family representative',
    'representative of the family',
    'on behalf of',
    'for and on behalf',
    'agent',
    'attorney',
    'caretaker',
    'head of family',
    'family head',
  ],

  /** S-PROPERTY-VAGUE: a boundary is specific if it has a digit (measurements, beacons) or one of these. */
  boundarySpecificHints: ['beacon', 'survey', 'metre', 'meter', 'feet', 'ft', 'coordinates', 'pillar', 'sq'],

  /** S-PAYMENT-PARTIAL: wording that shows a part payment. */
  partPaymentPhrases: ['part payment', 'part-payment', 'deposit', 'balance', 'instalment', 'installment', 'initial payment'],

  /** A-SALE-NOT-STATED: words (matched at word starts) showing an authority letter covers selling. */
  saleAuthorityStems: ['sell', 'sale', 'sold', 'alienat', 'dispos', 'transfer', 'assign', 'convey'],

  /** Comparisons: two plot sizes match when they differ by at most this fraction. */
  areaTolerance: 0.05,
  /** Comparisons: two amounts match when they differ by at most this fraction. */
  amountTolerance: 0.01,
  /** Comparisons: two locations match when at least this share of the shorter one's words appear in the other. */
  locationOverlap: 0.5,
} as const;

export type RulesConfig = {
  minConfidence: number;
  minNoticeDaysYearly: number;
  rentDiscretionPhrases: readonly string[];
  rentReviewMutualPhrases: readonly string[];
  yearlyPhrases: readonly string[];
  addressHints: readonly string[];
  depositRefundPhrases: readonly string[];
  maxAdvanceDays: number;
  depositNonRefundablePhrases: readonly string[];
  structuralRepairStems: readonly string[];
  tenantWords: readonly string[];
  landlordWords: readonly string[];
  maxFeePercent: number;
  maxTotalFeesPercent: number;
  extraLevyStems: readonly string[];
  cashPhrases: readonly string[];
  noReceiptPatterns: readonly string[];
  entryNoNoticePhrases: readonly string[];
  entryAnyTimePhrases: readonly string[];
  entryNoticeWords: readonly string[];
  noRefundPhrases: readonly string[];
  anyTimeTerminationPhrases: readonly string[];
  noticeUnequalRatio: number;
  noticeUnequalMinDiffDays: number;
  autoRenewPhrases: readonly string[];
  landlordRentPhrases: readonly string[];
  waiverPattern: string;
  courtPattern: string;
  landlordFinalPattern: string;
  prohibitionPattern: string;
  personalLifePattern: string;
  curfewPattern: string;
  priorWordsPattern: string;
  billWordsPattern: string;
  contradictionSlackDays: number;
  roomCountPattern: string;
  surveyPlanStems: readonly string[];
  lumpSumPhrases: readonly string[];
  sellerCapacityPhrases: readonly string[];
  boundarySpecificHints: readonly string[];
  partPaymentPhrases: readonly string[];
  saleAuthorityStems: readonly string[];
  areaTolerance: number;
  amountTolerance: number;
  locationOverlap: number;
};
