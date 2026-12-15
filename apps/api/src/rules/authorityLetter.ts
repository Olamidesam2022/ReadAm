import type { AuthorityLetterFields } from '../schemas/authorityLetter.js';
import { MISSING, containsStem, fieldText, isPresent, isSigned, quoted, type Rule } from './engine.js';

/** Power of attorney and family authority letter rules (compare only). Order here is the order flags are returned. */
export const authorityLetterRules: Array<Rule<AuthorityLetterFields>> = [
  {
    id: 'A-GRANTOR-MISSING',
    severity: 'high',
    docType: 'authority_letter',
    test: (f, cfg) => (!isPresent(f.grantor, cfg) ? MISSING : null),
  },
  {
    id: 'A-ATTORNEY-MISSING',
    severity: 'high',
    docType: 'authority_letter',
    test: (f, cfg) => (!isPresent(f.attorney, cfg) ? MISSING : null),
  },
  {
    id: 'A-PROPERTY-MISSING',
    severity: 'high',
    docType: 'authority_letter',
    test: (f, cfg) => (!isPresent(f.property, cfg) ? MISSING : null),
  },
  {
    id: 'A-SALE-NOT-STATED',
    severity: 'high',
    docType: 'authority_letter',
    test: (f, cfg) => {
      if (!isPresent(f.powers, cfg)) return MISSING;
      return containsStem(fieldText(f.powers), cfg.saleAuthorityStems) ? null : quoted(f.powers);
    },
  },
  {
    id: 'A-SIG-GRANTOR',
    severity: 'high',
    docType: 'authority_letter',
    test: (f, cfg) => (!isSigned(f.signatures.grantor, cfg) ? MISSING : null),
  },
  {
    id: 'A-WITNESS-MISSING',
    severity: 'medium',
    docType: 'authority_letter',
    test: (f, cfg) => (!isSigned(f.signatures.witness, cfg) || !isPresent(f.witnessName, cfg) ? MISSING : null),
  },
  {
    id: 'A-DATE-MISSING',
    severity: 'medium',
    docType: 'authority_letter',
    test: (f, cfg) => (!isPresent(f.documentDate, cfg) ? MISSING : null),
  },
];
