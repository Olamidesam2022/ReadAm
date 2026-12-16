import type { SaleFields } from '../schemas/sale.js';
import { MISSING, containsPhrase, containsStem, fieldText, isPresent, isSigned, quoted, type Rule } from './engine.js';

/** Receipt of sale and deed of assignment rules (PRD section 9). Order here is the order flags are returned. */

type Amount = { currency: string | null; value: number };

/**
 * Parses "NGN 1,500,000", "N1.5m", "₦ 2,000,000.00", "500k". Returns null when the text has no
 * single clear figure, so a comparison never fires on a guess.
 */
export function parseAmount(text: string | null | undefined): Amount | null {
  if (!text) return null;
  const currency = /₦|\bngn\b|\bnaira\b|\bn(?=\s?\d)/i.test(text)
    ? 'NGN'
    : /\$|\busd\b|\bdollars?\b/i.test(text)
      ? 'USD'
      : null;
  const matches = [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(million|m|thousand|k)?\b/gi)];
  const figures = matches
    .map(([, num, mult]) => {
      const base = Number((num ?? '').replace(/,/g, ''));
      const m = (mult ?? '').toLowerCase();
      const factor = m === 'million' || m === 'm' ? 1_000_000 : m === 'thousand' || m === 'k' ? 1_000 : 1;
      return base * factor;
    })
    .filter((n) => Number.isFinite(n) && n >= 100); // ignore stray small numbers like "1 plot"
  const distinct = [...new Set(figures)];
  if (distinct.length !== 1 || distinct[0] === undefined) return null;
  return { currency, value: distinct[0] };
}

function comparableAmounts(f: SaleFields): { price: number; paid: number } | null {
  const price = parseAmount(fieldText(f.price));
  const paid = parseAmount(fieldText(f.amountPaid));
  if (!price || !paid) return null;
  if (price.currency && paid.currency && price.currency !== paid.currency) return null;
  return { price: price.value, paid: paid.value };
}

const hasDigit = (s: string) => /\d/.test(s);

export const saleRules: Array<Rule<SaleFields>> = [
  {
    id: 'S-SELLER-MISSING',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => (!isPresent(f.seller, cfg) ? MISSING : null),
  },
  {
    id: 'S-SELLER-CAPACITY',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => {
      if (isPresent(f.authorityReference, cfg)) return null;
      if (isPresent(f.sellerCapacity, cfg) && containsPhrase(fieldText(f.sellerCapacity), cfg.sellerCapacityPhrases)) {
        return quoted(f.sellerCapacity);
      }
      if (isPresent(f.seller, cfg) && containsPhrase(fieldText(f.seller), cfg.sellerCapacityPhrases)) {
        return quoted(f.seller);
      }
      return null;
    },
  },
  {
    id: 'S-BUYER-MISSING',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => (!isPresent(f.buyer, cfg) ? MISSING : null),
  },
  {
    id: 'S-PROPERTY-VAGUE',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => {
      if (!isPresent(f.property, cfg) || !isPresent(f.plotSize, cfg) || !isPresent(f.boundaryDescription, cfg)) {
        return MISSING;
      }
      const boundary = fieldText(f.boundaryDescription);
      const specific = hasDigit(boundary) || containsPhrase(boundary, cfg.boundarySpecificHints);
      return specific ? null : quoted(f.boundaryDescription);
    },
  },
  {
    id: 'S-PRICE-MISSING',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => {
      if (!isPresent(f.price, cfg)) return MISSING;
      if (!isPresent(f.amountPaid, cfg)) return null;
      // Paying less than the total is S-PAYMENT-PARTIAL; paying more than the total is a mismatch.
      const amounts = comparableAmounts(f);
      return amounts && amounts.paid > amounts.price ? quoted(f.amountPaid) : null;
    },
  },
  {
    id: 'S-PAYMENT-PARTIAL',
    severity: 'medium',
    docType: 'sale',
    test: (f, cfg) => {
      if (isPresent(f.paymentTerms, cfg) || !isPresent(f.amountPaid, cfg)) return null;
      const amounts = isPresent(f.price, cfg) ? comparableAmounts(f) : null;
      const partial =
        (amounts !== null && amounts.paid < amounts.price) ||
        containsPhrase(fieldText(f.amountPaid), cfg.partPaymentPhrases);
      return partial ? quoted(f.amountPaid) : null;
    },
  },
  {
    id: 'S-TITLE-NOT-REFERENCED',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => (!isPresent(f.titleReference, cfg) ? MISSING : null),
  },
  {
    // A title is cited but no survey plan. (No title at all is S-TITLE-NOT-REFERENCED, which already names the survey plan.)
    id: 'S-SURVEY-PLAN-MISSING',
    severity: 'medium',
    docType: 'sale',
    test: (f, cfg) => {
      if (!isPresent(f.titleReference, cfg) || isPresent(f.surveyPlanReference, cfg)) return null;
      const elsewhere = [f.titleReference, f.boundaryDescription, f.property]
        .filter((field) => isPresent(field, cfg))
        .some((field) => containsStem(fieldText(field), cfg.surveyPlanStems));
      return elsewhere ? null : MISSING;
    },
  },
  {
    // One sum for land and other charges, or charges listed without amounts.
    id: 'S-PAYMENT-NOT-ITEMISED',
    severity: 'medium',
    docType: 'sale',
    test: (f, cfg) => {
      const charges = isPresent(f.otherCharges, cfg) ? fieldText(f.otherCharges) : null;
      if (charges && !/\d/.test(charges)) return quoted(f.otherCharges);
      if (charges && hasDigit(charges)) return null; // the charges have their own amounts
      for (const field of [f.price, f.amountPaid]) {
        if (isPresent(field, cfg) && containsPhrase(fieldText(field), cfg.lumpSumPhrases)) return quoted(field);
      }
      return null;
    },
  },
  {
    id: 'S-CONSENT-NOT-MENTIONED',
    severity: 'medium',
    docType: 'sale',
    test: (f, cfg) =>
      f.docKind.value === 'deed' && f.docKind.confidence >= cfg.minConfidence && !f.governorConsentMentioned
        ? MISSING
        : null,
  },
  {
    id: 'S-SIG-SELLER',
    severity: 'high',
    docType: 'sale',
    test: (f, cfg) => (!isSigned(f.signatures.seller, cfg) ? MISSING : null),
  },
  {
    id: 'S-WITNESS-MISSING',
    severity: 'medium',
    docType: 'sale',
    test: (f, cfg) =>
      !isSigned(f.signatures.witness, cfg) || !isPresent(f.witnessName, cfg) || f.blankWitnessLine ? MISSING : null,
  },
  {
    id: 'S-DATE-MISSING',
    severity: 'medium',
    docType: 'sale',
    test: (f, cfg) => (!isPresent(f.documentDate, cfg) ? MISSING : null),
  },
];
