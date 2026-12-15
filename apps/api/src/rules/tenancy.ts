import type { TenancyFields } from '../schemas/tenancy.js';
import type { RulesConfig } from './config.js';
import { MISSING, containsPhrase, containsStem, fieldText, isPresent, isSigned, quoted, type Rule } from './engine.js';
import { parseNoticeDays } from './noticeParser.js';

/** Tenancy agreement rules (PRD section 9). Order here is the order flags are returned. */

const hasDigit = (s: string) => /\d/.test(s);

function isYearly(f: TenancyFields, cfg: RulesConfig): boolean {
  return [f.rentFrequency, f.duration, f.rentAmount].some(
    (field) => isPresent(field, cfg) && containsPhrase(fieldText(field), cfg.yearlyPhrases),
  );
}

function hasRentFrequency(f: TenancyFields, cfg: RulesConfig): boolean {
  if (isPresent(f.rentFrequency, cfg)) return true;
  // Frequency is often written inside the amount: "NGN 600,000 per annum".
  return (
    isPresent(f.rentAmount, cfg) &&
    /\b(per|a|each|every)\s+(year|annum|month|quarter|week)\b|\bp\.?\s?a\.?\b|\b(yearly|annually|monthly|quarterly)\b/i.test(
      fieldText(f.rentAmount),
    )
  );
}

export const tenancyRules: Array<Rule<TenancyFields>> = [
  {
    id: 'T-PARTIES-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.landlord, cfg) || !isPresent(f.tenant, cfg) ? MISSING : null),
  },
  {
    id: 'T-PROPERTY-VAGUE',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.property, cfg)) return MISSING;
      const text = fieldText(f.property);
      return hasDigit(text) || containsPhrase(text, cfg.addressHints) ? null : quoted(f.property);
    },
  },
  {
    id: 'T-DURATION-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.startDate, cfg) || !isPresent(f.duration, cfg) ? MISSING : null),
  },
  {
    id: 'T-RENT-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.rentAmount, cfg) || !hasRentFrequency(f, cfg) ? MISSING : null),
  },
  {
    id: 'T-RENT-DISCRETION',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.rentReviewClause, cfg)) return null;
      const text = fieldText(f.rentReviewClause);
      const unilateral =
        containsPhrase(text, cfg.rentDiscretionPhrases) && !containsPhrase(text, cfg.rentReviewMutualPhrases);
      return unilateral ? quoted(f.rentReviewClause) : null;
    },
  },
  {
    id: 'T-NOTICE-MISSING',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.noticePeriod, cfg) ? MISSING : null),
  },
  {
    id: 'T-NOTICE-SHORT',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.noticePeriod, cfg) || !isYearly(f, cfg)) return null;
      const days = parseNoticeDays(fieldText(f.noticePeriod));
      return days !== null && days < cfg.minNoticeDaysYearly ? quoted(f.noticePeriod) : null;
    },
  },
  {
    id: 'T-DEPOSIT-UNCLEAR',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => {
      if (!isPresent(f.depositClause, cfg)) return null;
      return containsStem(fieldText(f.depositClause), cfg.depositRefundPhrases) ? null : quoted(f.depositClause);
    },
  },
  {
    id: 'T-REPAIRS-UNCLEAR',
    severity: 'low',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.repairsClause, cfg) ? MISSING : null),
  },
  {
    id: 'T-SIG-LANDLORD',
    severity: 'high',
    docType: 'tenancy',
    test: (f, cfg) => (!isSigned(f.signatures.landlord, cfg) ? MISSING : null),
  },
  {
    id: 'T-SIG-TENANT',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => (!isSigned(f.signatures.tenant, cfg) ? MISSING : null),
  },
  {
    id: 'T-WITNESS-MISSING',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) =>
      !isSigned(f.signatures.witness, cfg) || !isPresent(f.witnessName, cfg) || f.blankWitnessLine ? MISSING : null,
  },
  {
    id: 'T-DATE-MISSING',
    severity: 'medium',
    docType: 'tenancy',
    test: (f, cfg) => (!isPresent(f.documentDate, cfg) ? MISSING : null),
  },
];
