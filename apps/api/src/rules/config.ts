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

  /** T-PROPERTY-VAGUE: a property description is specific if it contains a digit or one of these words. */
  addressHints: [
    'street', 'st.', 'road', 'rd', 'avenue', 'ave', 'close', 'crescent', 'lane', 'way', 'drive', 'estate',
    'flat', 'unit', 'block', 'plot', 'apartment', 'no.', 'layout', 'junction',
  ],

  /** T-DEPOSIT-UNCLEAR: a deposit clause is clear if it has a word starting with any of these stems. */
  depositRefundPhrases: ['refund', 'return', 'repay', 'reimburs', 'forfeit', 'deduct', 'non-refundable'],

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
  sellerCapacityPhrases: readonly string[];
  boundarySpecificHints: readonly string[];
  partPaymentPhrases: readonly string[];
  saleAuthorityStems: readonly string[];
  areaTolerance: number;
  amountTolerance: number;
  locationOverlap: number;
};
