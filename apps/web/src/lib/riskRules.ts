import type { ReadQuality, Severity } from '../api/schemas';

/** Overall risk rules, tried in order (first match wins): unreadable, stop, caution, clear. */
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

  /** The positive "No major problems found" state on one result: no high flags, and at most this many medium flags. */
  noMajorProblems: {
    maxMediumFlags: 2,
  },
};
