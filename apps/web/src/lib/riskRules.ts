import type { ReadQuality, Severity } from '../api/schemas';

export const RISK_RULES = {
  unreadable: {
    readQualities: ['poor'] as readonly ReadQuality[],
    maxEmptyFields: 3,
  },

  stop: {
    highFlags: 2,
    /** One high flag with any of these ids is enough. The API must send exactly these ids. */
    criticalFlagIds: [
      'S-SELLER-CAPACITY',
      'S-TITLE-NOT-REFERENCED',
      'S-SIG-SELLER',
      'T-SIG-LANDLORD',
    ] as readonly string[],
    mismatchSeverities: ['high'] as readonly Severity[],
  },

  caution: {
    highFlags: 1,
    mediumFlags: 2,
    mismatches: 1,
  },

  noMajorProblems: {
    maxMediumFlags: 2,
  },
};
