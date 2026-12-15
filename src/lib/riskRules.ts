import type { ReadQuality, Severity } from '../api/schemas';

/**
 * The rules for the overall risk level. Change the numbers and lists here;
 * risk.ts applies them, and the "How is this decided?" text reads them too.
 *
 * The rules are tried in this order, and the first one that fits wins:
 *   1. unreadable  "Could not fully read this document"
 *   2. stop        "Do not pay yet"
 *   3. caution     "Proceed with caution"
 *   4. clear       "No major red flags"
 */
export const RISK_RULES = {
  unreadable: {
    /** Read qualities that are never trusted enough for another level. */
    readQualities: ['poor'] as readonly ReadQuality[],
    /** MORE than this many empty summary fields also means "could not fully read". */
    maxEmptyFields: 3,
  },

  stop: {
    /** This many high flags, or more. */
    highFlags: 2,
    /** One high flag with any of these ids is enough. The API must send exactly these ids. */
    criticalFlagIds: [
      'S-SELLER-CAPACITY', // nothing shows the seller may sell
      'S-TITLE-NOT-REFERENCED', // no title document is mentioned
      'S-SIG-SELLER', // the seller has not signed
      'T-SIG-LANDLORD', // the landlord has not signed
    ] as readonly string[],
    /** Comparing documents: one mismatch this serious is enough. */
    mismatchSeverities: ['high'] as readonly Severity[],
  },

  caution: {
    /** This many high flags, or more (two or more is already "stop"). */
    highFlags: 1,
    /** This many medium flags, or more. */
    mediumFlags: 2,
    /** Comparing documents: this many mismatches of any severity, or more. */
    mismatches: 1,
  },
};
