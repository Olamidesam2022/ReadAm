import type { FieldKey, SignerKey } from './fields';
import { MAX_PAGES } from './limits';

/** Copy for the live-API features. The Pidgin is written to read naturally, not word for word. */
export const liveEn = {
  read: {
    title: 'What we read',
    intro: 'The details we found on your paper.',
    notFound: (n: number) => (n === 1 ? '1 detail was not found in your document.' : `${n} details were not found in your document.`),
    nothingFound: 'We could not read any details from this paper.',
    doubleCheck: 'Please double-check',
    signaturesTitle: 'Signatures',
    signed: 'Signed',
    notSigned: 'No signature found',
    signUnclear: 'Not clear',
    yes: 'Yes',
    no: 'No',
    docKinds: { receipt: 'Receipt of sale', deed: 'Deed of assignment or conveyance' } as Record<'receipt' | 'deed', string>,
    fieldNames: {
      landlord: 'Landlord',
      tenant: 'Tenant',
      property: 'Property',
      rentAmount: 'Rent',
      rentFrequency: 'Paid every',
      startDate: 'Starts',
      duration: 'How long',
      noticePeriod: 'Notice period',
      rentReviewClause: 'Rent increase clause',
      depositClause: 'Caution or deposit',
      repairsClause: 'Repairs',
      documentDate: 'Date on the paper',
      witnessName: 'Witness',
      docKind: 'Kind of paper',
      seller: 'Seller',
      buyer: 'Buyer',
      sellerCapacity: 'Seller signs as',
      authorityReference: 'Proof of authority',
      plotSize: 'Plot size',
      boundaryDescription: 'Boundaries',
      price: 'Price',
      amountPaid: 'Amount paid',
      paymentTerms: 'Payment terms',
      titleReference: 'Title document',
      governorConsentMentioned: "Governor's consent mentioned",
      ownerName: 'Owner',
      location: 'Location',
      planNumber: 'Survey plan number',
      surveyorName: 'Surveyor',
      surveyDate: 'Survey date',
      beaconNumbers: 'Beacon numbers',
      coordinates: 'Coordinates',
      lodgementStamp: 'Lodgement stamp',
      grantor: 'Owner giving authority',
      attorney: 'Person given authority',
      powers: 'What they may do',
      expiry: 'Ends',
    } as Record<FieldKey, string>,
    signers: {
      landlord: 'Landlord',
      tenant: 'Tenant',
      witness: 'Witness',
      seller: 'Seller',
      buyer: 'Buyer',
      surveyor: 'Surveyor',
      grantor: 'Owner',
      attorney: 'Person given authority',
    } as Record<SignerKey, string>,
  },

  flagList: {
    /** "4 serious, 6 to check". */
    tally: (serious: number, toCheck: number) => {
      if (serious + toCheck === 0) return 'Nothing flagged';
      if (toCheck === 0) return `${serious} serious`;
      if (serious === 0) return `${toCheck} to check`;
      return `${serious} serious, ${toCheck} to check`;
    },
    showAll: (n: number) => `Show all (${n} more)`,
    hideOthers: 'Show serious ones only',
  },

  quality: {
    title: 'Photo hard to read',
    body: 'Retake it in good light, with the paper flat and all four edges visible. Some details below may be missing or wrong.',
    retake: 'Retake photo',
    upload: 'Upload a clearer file',
  },

  pages: {
    addPage: 'Add another page',
    pageLabel: (n: number) => `Page ${n}`,
    count: (n: number) => (n === 1 ? '1 page' : `${n} pages`),
    removePage: (n: number) => `Remove page ${n}`,
    combining: 'Putting your pages together…',
    hint: `Several pages? Add up to ${MAX_PAGES} photos and we send them as one document.`,
  },

  wait: {
    waking: 'Waking up the server. This can take up to a minute the first time.',
    stillSending: 'Still sending your file. Please keep this page open.',
  },

  errorDetail: {
    reference: (id: string) => `Reference: ${id}`,
    referenceHelp: 'Share this reference if you contact us.',
    retryAt: (time: string) => `Try again after ${time}.`,
    retryLater: 'Try again in about an hour.',
    limit: (n: number) => `ReadAm allows ${n} checks an hour from each connection.`,
  },
};

export type LiveStrings = typeof liveEn;

export const livePcm: LiveStrings = {
  read: {
    title: 'Wetin we read',
    intro: 'Di details wey we see for your paper.',
    notFound: (n: number) => (n === 1 ? 'We no see 1 detail for your document.' : `We no see ${n} details for your document.`),
    nothingFound: 'We no fit read any detail from dis paper.',
    doubleCheck: 'Abeg check am again',
    signaturesTitle: 'Signatures',
    signed: 'E don sign',
    notSigned: 'We no see signature',
    signUnclear: 'E no clear',
    yes: 'Yes',
    no: 'No',
    docKinds: { receipt: 'Receipt of sale', deed: 'Deed of assignment or conveyance' },
    fieldNames: {
      landlord: 'Landlord',
      tenant: 'Tenant',
      property: 'Property',
      rentAmount: 'Rent',
      rentFrequency: 'How often you go pay',
      startDate: 'E go start',
      duration: 'How long',
      noticePeriod: 'Notice',
      rentReviewClause: 'Rent increase clause',
      depositClause: 'Caution or deposit',
      repairsClause: 'Repairs',
      documentDate: 'Date wey dey di paper',
      witnessName: 'Witness',
      docKind: 'Which kind paper',
      seller: 'Seller',
      buyer: 'Buyer',
      sellerCapacity: 'Seller sign as',
      authorityReference: 'Proof say dem give am power',
      plotSize: 'Plot size',
      boundaryDescription: 'Boundaries',
      price: 'Price',
      amountPaid: 'Money wey you don pay',
      paymentTerms: 'How you go pay',
      titleReference: 'Title document',
      governorConsentMentioned: 'Dem mention governor consent',
      ownerName: 'Owner',
      location: 'Where e dey',
      planNumber: 'Survey plan number',
      surveyorName: 'Surveyor',
      surveyDate: 'Survey date',
      beaconNumbers: 'Beacon numbers',
      coordinates: 'Coordinates',
      lodgementStamp: 'Lodgement stamp',
      grantor: 'Owner wey give power',
      attorney: 'Person wey get di power',
      powers: 'Wetin dem fit do',
      expiry: 'E go end',
    },
    signers: {
      landlord: 'Landlord',
      tenant: 'Tenant',
      witness: 'Witness',
      seller: 'Seller',
      buyer: 'Buyer',
      surveyor: 'Surveyor',
      grantor: 'Owner',
      attorney: 'Person wey get di power',
    },
  },

  flagList: {
    tally: (serious: number, toCheck: number) => {
      if (serious + toCheck === 0) return 'Nothing to flag';
      if (toCheck === 0) return `${serious} serious one${serious === 1 ? '' : 's'}`;
      if (serious === 0) return `${toCheck} to check`;
      return `${serious} serious, ${toCheck} to check`;
    },
    showAll: (n: number) => `Show all (${n} more)`,
    hideOthers: 'Show only di serious ones',
  },

  quality: {
    title: 'Di photo no clear well',
    body: 'Snap am again for better light. Make di paper lie flat and make all di four edges show. Some details wey dey down fit miss or no correct.',
    retake: 'Snap am again',
    upload: 'Upload file wey clear pass',
  },

  pages: {
    addPage: 'Add anoda page',
    pageLabel: (n: number) => `Page ${n}`,
    count: (n: number) => (n === 1 ? '1 page' : `${n} pages`),
    removePage: (n: number) => `Remove page ${n}`,
    combining: 'We dey join your pages together…',
    hint: `Na plenty pages? Add reach ${MAX_PAGES} photos, we go send dem as one document.`,
  },

  wait: {
    waking: 'We dey wake di server. E fit take reach one minute for di first time.',
    stillSending: 'We still dey send your file. Abeg no close dis page.',
  },

  errorDetail: {
    reference: (id: string) => `Reference: ${id}`,
    referenceHelp: 'If you contact us, send dis reference.',
    retryAt: (time: string) => `Try again after ${time}.`,
    retryLater: 'Try again after like one hour.',
    limit: (n: number) => `ReadAm dey allow ${n} checks every hour for each connection.`,
  },
};
