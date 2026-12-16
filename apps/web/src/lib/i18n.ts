import { createContext, useContext } from 'react';
import type { DocType, Lang, Severity } from '../api/schemas';
import { featuresEn, featuresPcm } from './i18nFeatures';
import { liveEn, livePcm } from './i18nLive';
import { MAX_FILE_MB, MAX_PAGES } from './limits';

const en = {
  ...featuresEn,
  ...liveEn,

  langName: { en: 'English', pcm: 'Pidgin' } as Record<Lang, string>,
  langToggleLabel: 'Language',
  skipToContent: 'Skip to main content',
  wordmarkLabel: 'ReadAm home',
  howItWorksButton: 'How it works',
  tagline: 'Read am before you sign am.',

  offline: 'You are offline. Check your connection.',

  disclaimer: 'This is information to help you ask better questions, not legal advice.',
  disclaimerMore:
    'ReadAm explains what your paper says in plain words. It can miss things or misread a photo. Before you pay any money, check the details with a lawyer or the land registry.',
  disclaimerExpand: 'More',
  disclaimerCollapse: 'Less',

  headline: 'Understand your property paper before you sign it.',
  intro: 'Upload a tenancy agreement or a receipt of sale. We explain it in plain words and show you what to check.',
  docTypeLegend: 'What kind of paper is this?',
  docTypes: {
    tenancy: { title: 'Tenancy agreement', description: 'Renting a house, flat, room or shop.' },
    sale: { title: 'Receipt of sale or deed', description: 'Buying land or a house.' },
    survey_plan: { title: 'Survey plan', description: 'The drawing that shows the size and position of the land.' },
    authority_letter: { title: 'Power of attorney or family letter', description: 'A paper that lets someone act for the owner.' },
  } as Record<DocType, { title: string; description: string }>,
  docTypeError: 'Choose a document type to continue.',
  fileLegend: 'Add your document',
  dropzoneHint: 'Drag your file here, or',
  dropHere: 'Drop your file here',
  takePhoto: 'Take a photo',
  uploadFile: 'Upload a file',
  fileFormats: `JPG, PNG or PDF, up to ${MAX_FILE_MB} MB and ${MAX_PAGES} pages`,
  preparingFile: 'Preparing your file…',
  removeFile: (name: string) => `Remove ${name}`,
  compressedFrom: (size: string) => `reduced from ${size}`,
  uploading: 'Uploading',
  cancelUpload: 'Cancel upload',
  fileErrors: {
    type: 'This file type is not supported. Use JPG, PNG or PDF.',
    size: `This file is over ${MAX_FILE_MB} MB. Choose a smaller file or retake the photo.`,
    pages: `This PDF has more than ${MAX_PAGES} pages. Upload only the pages that matter.`,
    corrupt: 'We could not read this file. It may be damaged or in a format we do not support. Try another file or take a photo.',
    camera: 'Camera access is off. Allow it in your browser settings or upload a file instead.',
    small: 'This image is too small to read. Use a larger photo.',
    missing: 'Add a photo or file of your document to continue.',
    pageLimit: `You can add up to ${MAX_PAGES} pages.`,
    pagesTooBig: `These pages are over ${MAX_FILE_MB} MB together. Remove a page or retake it.`,
    onlyPhotos: 'Only JPG or PNG photos can be added as extra pages. To send a PDF, remove the photos first.',
  },
  privacyLine: 'Your document is not saved.',
  privacyTitle: 'Your privacy',
  privacyBody:
    'Your document is only used to write this explanation. We do not keep the file or the result, and neither is saved on this device. When you leave or start again, it is gone.',
  close: 'Close',
  analyse: 'Analyse document',
  analysing: 'Analysing…',
  offlineHelp: 'Analysis needs an internet connection. Reading guides works offline.',

  processingTitle: 'Reading your document',
  processingIntro: 'This usually takes less than a minute.',
  stages: ['Reading document', 'Checking for risks', 'Writing explanation'] as readonly [string, string, string],
  stageStatus: { done: 'done', active: 'in progress', pending: 'not started' },
  stageAnnouncement: (n: number, label: string) => `Step ${n} of 3: ${label}`,
  slowNotice: 'This is taking longer than usual. Please keep this page open.',
  cancel: 'Cancel',
  cancelConfirmTitle: 'Cancel this analysis?',
  cancelConfirmBody: 'Your file will stay selected so you can try again.',
  keepWaiting: 'Keep waiting',
  cancelAnalysis: 'Cancel analysis',
  cancelledToast: 'Analysis cancelled. Your file is still selected.',

  resultsTitle: 'Here is what we found',
  summaryTitle: 'Summary',
  fieldLabels: {
    parties: 'Parties',
    property: 'Property',
    amountTenancy: 'Rent',
    amountSale: 'Price',
    duration: 'Duration',
    keyDates: 'Key dates',
    signatures: 'Signatures',
  },
  notFoundInDocument: 'Not found in document',
  lowConfidence: 'Please double-check',
  signatureRoles: {
    tenancy: { firstParty: 'Landlord', secondParty: 'Tenant', witness: 'Witness' },
    sale: { firstParty: 'Seller', secondParty: 'Buyer', witness: 'Witness' },
    survey_plan: { firstParty: 'Surveyor', secondParty: 'Owner', witness: 'Witness' },
    authority_letter: { firstParty: 'Giver', secondParty: 'Receiver', witness: 'Witness' },
  } as Record<DocType, { firstParty: string; secondParty: string; witness: string }>,
  signatureState: { yes: 'signed', no: 'not signed', unknown: 'unclear' },
  goodDocNote: 'No major red flags found. Still read every clause and verify at the land registry.',
  // The positive state at the top of the results. Never say "safe to sign" or anything that sounds like legal approval.
  noMajorProblems: {
    title: 'No major problems found',
    body: 'From what we could read, this document looks fair.',
    checklistTitle: 'Before you sign or pay',
    remaining: (n: number) => (n === 1 ? '1 smaller point to check below' : `${n} smaller points to check below`),
  },
  flagsTitle: 'Things to check',
  flagsCount: (n: number) => (n === 1 ? '1 item' : `${n} items`),
  noFlags: 'We did not find anything to flag in this document.',
  severity: { high: 'High risk', medium: 'Medium risk', low: 'Low risk' } as Record<Severity, string>,
  quoteLabel: 'From your document',
  quoteMissing: 'Not found in your document',
  showMore: 'Show more',
  showLess: 'Show less',
  whyItMatters: 'Why this matters',
  checklistTitle: 'Verify before you pay',
  checklistIntro: 'Tick each step as you do it. Ticks are not saved.',
  checklistProgress: (done: number, total: number) => `${done} of ${total} done`,
  noChecklist: 'There are no extra checks for this document. Still confirm the details yourself before you pay.',
  copySummary: 'Copy summary',
  analyseAnother: 'Analyse another document',
  copied: 'Summary copied',
  copyFailed: 'Could not copy. Select the text and copy it manually.',
  langSwitchFailed: 'Could not switch language. Try again.',
  loadingExplanation: 'Loading explanation…',

  errors: {
    unreadable: {
      title: 'Too blurry to read',
      body: 'We could not read the words on this photo.',
      tip: 'Place the paper on a flat surface in good light, then retake.',
      action: 'Retake photo',
      secondary: 'Upload a different file',
    },
    wrongDoc: {
      titleTenancy: 'This does not look like a tenancy agreement',
      titleSale: 'This does not look like a receipt of sale or deed',
      body: 'Check that you chose the right document type, or upload a different file.',
      changeType: 'Change document type',
      changeFile: 'Upload a different file',
    },
    rateLimited: {
      title: 'Too many requests',
      body: 'Too many requests. Please wait a few minutes and try again.',
      wait: (time: string) => `You can try again in ${time}.`,
      action: 'Try again',
    },
    server: {
      title: 'Something went wrong on our side.',
      body: 'This was not your fault. Your file is still here, so you can try again.',
      action: 'Try again',
    },
    expired: {
      title: 'This result has expired',
      body: 'This result has expired. Please upload the document again.',
      action: 'Upload again',
    },
    timeout: {
      title: 'This took too long.',
      body: 'The analysis did not finish in time. Your file is still here.',
      retry: 'Retry',
      cancel: 'Cancel',
    },
    network: {
      title: 'Connection lost',
      body: "Couldn't reach ReadAm. Check your connection and try again.",
      action: 'Try again',
    },
  },
  startOver: 'Start over',

  notFoundTitle: 'Page not found',
  notFoundBody: 'This page does not exist. It may have been moved, or the link may be wrong.',
  notFoundAction: 'Go to ReadAm',

  howTitle: 'How ReadAm works',
  howSteps: [
    { title: 'Choose your paper', body: 'Tell us if it is a tenancy agreement, or a receipt or deed of sale.' },
    { title: 'Snap or upload it', body: 'Take a clear photo of each page, or upload a PDF. We do not save it.' },
    { title: 'Read before you sign', body: 'Get a plain summary, the risks, and what to check before you pay.' },
  ],
  howDismiss: 'Got it',

  toastDismiss: 'Dismiss notification',
  fileSize: { bytes: 'bytes', kb: 'KB', mb: 'MB' },

  copy: {
    heading: 'ReadAm summary',
    details: 'Details',
    quote: 'Quote',
  },

  landing: {
    navCta: 'Check a paper',
    eyebrow: 'For renters and buyers in Nigeria',
    heroTitleA: 'Read am before you',
    heroTitleB: 'sign am.',
    heroBody:
      'Snap your tenancy agreement or receipt of sale. ReadAm explains it in plain English or Pidgin, marks the risky parts, and tells you what to check before you pay.',
    heroCta: 'Check your paper',
    heroSecondary: 'See how it works',
    heroTrust: ['No sign-up', 'Your document is not saved', 'Answer in under a minute'],
    paper: {
      ariaLabel:
        'Example: ReadAm reads a tenancy agreement, marks a rent clause as high risk, a caution fee clause as medium risk, and notes that the notice period is missing.',
      scanning: 'Reading…',
      done: 'Done',
      notes: [
        { severity: 'high' as Severity, title: 'Rent can change anytime' },
        { severity: 'medium' as Severity, title: 'Refund is unclear' },
      ],
      missing: 'No notice period in this paper',
      noWitness: 'No witness',
      stamp: 'Read am',
    },
    marqueeLabel: 'Words we flag',
    finePrintTitle: 'The paper says one thing. It means another.',
    finePrintBody: 'ReadAm turns legal words into plain ones, and shows you the exact line it is talking about.',
    finePrintSays: 'The paper says',
    finePrintMeans: 'What it means',
    finePrint: [
      {
        tag: 'Tenancy',
        quote: 'The Landlord reserves the right to review the rent at any time, at the Landlord’s sole discretion.',
        mark: 'at any time',
        meaning: 'Your rent can go up even after you have paid for two years.',
      },
      {
        tag: 'Tenancy',
        quote: 'The caution deposit shall be refunded subject to the condition of the premises.',
        mark: 'subject to the condition',
        meaning: 'No date and no list. The landlord alone decides if you get your deposit back.',
      },
      {
        tag: 'Land sale',
        quote: 'Received the sum of ₦4,500,000 being full payment for the plot of land situated at Ikota.',
        mark: 'full payment',
        meaning: 'This proves you paid. It does not prove the seller owns the land.',
      },
    ],
    howTitle: 'How it works',
    howBody: 'Three steps. No account, no forms.',
    getTitle: 'What you get',
    gets: [
      {
        title: 'A plain summary',
        body: 'Who the parties are, the property, the amount, the duration and key dates, in simple words.',
      },
      {
        title: 'Risk flags, with proof',
        body: 'Each flag shows the exact words from your paper, how serious it is, and why it matters.',
      },
      {
        title: 'A checklist before you pay',
        body: 'Practical steps to take with the landlord, the seller, a lawyer or the land registry.',
      },
    ],
    example: {
      flagTitle: "Rent can be changed at the landlord's discretion",
      flagBody: 'The landlord can raise the rent even after you have paid two years in advance.',
    },
    langTitle: 'In English or Pidgin',
    langBody: 'Switch language at any time, even after your result is ready. Same paper, same flags, in the words you are most comfortable with.',
    privacyTitle: 'Your paper stays your business',
    privacyPoints: ['We do not keep your file or your result.', 'Your paper is never saved on your phone.', 'No account, no phone number, no email.'],
    privacyCaption: 'Gone when you leave',
    faqTitle: 'Questions',
    faqs: [
      {
        q: 'Is this legal advice?',
        a: 'No. ReadAm helps you understand your paper and ask better questions. It can miss things or misread a photo, so check important details with a lawyer or the land registry before you pay.',
      },
      {
        q: 'Which papers can it read?',
        a: 'Tenancy agreements (for a house, flat, room or shop) and receipts of sale or deeds (for land or a house).',
      },
      {
        q: 'What do I need?',
        a: `A clear photo or a PDF of the paper. JPG, PNG or PDF, up to ${MAX_FILE_MB} MB and ${MAX_PAGES} pages. You can add several photos, one per page. Place the paper flat in good light.`,
      },
      {
        q: 'How long does it take?',
        a: 'Usually less than a minute.',
      },
      {
        q: 'What happens to my document?',
        a: 'It is only used to write your explanation. We do not keep the file or the result. When you leave or start again, it is gone.',
      },
    ],
    finalTitle: 'About to pay? Read am first.',
    finalBody: 'It takes a minute. It could save you a year of rent.',
    finalCta: 'Check your paper now',
    badge: 'READ AM BEFORE YOU SIGN AM • CHECK BEFORE YOU PAY • ',
    footer: 'ReadAm explains property papers in plain words. It is not a law firm.',
  },
};

export type Strings = typeof en;

const pcm: Strings = {
  ...featuresPcm,
  ...livePcm,

  langName: { en: 'English', pcm: 'Pidgin' },
  langToggleLabel: 'Language',
  skipToContent: 'Jump go main content',
  wordmarkLabel: 'ReadAm home',
  howItWorksButton: 'How e dey work',
  tagline: 'Read am before you sign am.',

  offline: 'You no get network. Check your connection.',

  disclaimer: 'Dis na information to help you ask better questions, e no be legal advice.',
  disclaimerMore:
    'ReadAm dey explain wetin your paper talk for simple words. E fit miss some tins or read photo wrong. Before you pay any money, check di details with lawyer or land registry.',
  disclaimerExpand: 'More',
  disclaimerCollapse: 'Less',

  headline: 'Understand your property paper before you sign am.',
  intro: 'Upload tenancy agreement or receipt of sale. We go explain am for simple words and show you wetin to check.',
  docTypeLegend: 'Which kind paper be dis?',
  docTypes: {
    tenancy: { title: 'Tenancy agreement', description: 'To rent house, flat, room or shop.' },
    sale: { title: 'Receipt of sale or deed', description: 'To buy land or house.' },
    survey_plan: { title: 'Survey plan', description: 'Di drawing wey show di size and position of di land.' },
    authority_letter: { title: 'Power of attorney or family letter', description: 'Paper wey allow person act for di owner.' },
  },
  docTypeError: 'Choose di document type before you continue.',
  fileLegend: 'Add your document',
  dropzoneHint: 'Drag your file come here, or',
  dropHere: 'Drop your file here',
  takePhoto: 'Snap photo',
  uploadFile: 'Upload file',
  fileFormats: `JPG, PNG or PDF, no pass ${MAX_FILE_MB} MB and ${MAX_PAGES} pages`,
  preparingFile: 'We dey prepare your file…',
  removeFile: (name: string) => `Remove ${name}`,
  compressedFrom: (size: string) => `e don reduce from ${size}`,
  uploading: 'E dey upload',
  cancelUpload: 'Cancel upload',
  fileErrors: {
    type: 'We no dey accept dis kain file. Use JPG, PNG or PDF.',
    size: `Dis file pass ${MAX_FILE_MB} MB. Choose smaller file or snap di photo again.`,
    pages: `Dis PDF get pass ${MAX_PAGES} pages. Upload only di pages wey matter.`,
    corrupt: 'We no fit read dis file. E fit don spoil, or na format wey we no dey accept. Try anoda file or snap photo.',
    camera: 'Camera access dey off. Allow am for your browser settings or upload file instead.',
    small: 'Dis picture too small to read. Use bigger photo.',
    missing: 'Add photo or file of your document before you continue.',
    pageLimit: `You fit add only ${MAX_PAGES} pages.`,
    pagesTooBig: `All dis pages together pass ${MAX_FILE_MB} MB. Remove one page or snap am again.`,
    onlyPhotos: 'Na only JPG or PNG photo you fit add as extra page. If na PDF you wan send, remove di photos first.',
  },
  privacyLine: 'We no dey save your document.',
  privacyTitle: 'Your privacy',
  privacyBody:
    'We dey use your document only to write dis explanation. We no dey keep di file or di result, and none of dem dey save for dis phone or computer. Once you comot or start again, e don go.',
  close: 'Close',
  analyse: 'Check di document',
  analysing: 'E dey check…',
  offlineHelp: 'To check document need internet. You fit still read di guides offline.',

  processingTitle: 'We dey read your document',
  processingIntro: 'E no dey pass one minute.',
  stages: ['We dey read di document', 'We dey check for wahala', 'We dey write di explanation'],
  stageStatus: { done: 'e don finish', active: 'e dey go on', pending: 'e never start' },
  stageAnnouncement: (n: number, label: string) => `Step ${n} for 3: ${label}`,
  slowNotice: 'Dis one dey take time pass as e suppose. Abeg no close dis page.',
  cancel: 'Cancel',
  cancelConfirmTitle: 'You wan cancel dis check?',
  cancelConfirmBody: 'Your file go still dey, so you fit try again.',
  keepWaiting: 'Make I wait',
  cancelAnalysis: 'Cancel am',
  cancelledToast: 'We don cancel am. Your file still dey.',

  resultsTitle: 'See wetin we find',
  summaryTitle: 'Summary',
  fieldLabels: {
    parties: 'Di people',
    property: 'Property',
    amountTenancy: 'Rent',
    amountSale: 'Price',
    duration: 'How long',
    keyDates: 'Important dates',
    signatures: 'Signatures',
  },
  notFoundInDocument: 'We no see am for di document',
  lowConfidence: 'Abeg check am again',
  signatureRoles: {
    tenancy: { firstParty: 'Landlord', secondParty: 'Tenant', witness: 'Witness' },
    sale: { firstParty: 'Seller', secondParty: 'Buyer', witness: 'Witness' },
    survey_plan: { firstParty: 'Surveyor', secondParty: 'Owner', witness: 'Witness' },
    authority_letter: { firstParty: 'Giver', secondParty: 'Receiver', witness: 'Witness' },
  },
  signatureState: { yes: 'don sign', no: 'never sign', unknown: 'no clear' },
  goodDocNote: 'We no see any big red flag. But still read every clause and verify for di land registry.',
  noMajorProblems: {
    title: 'We no see any big wahala',
    body: 'From wetin we fit read, dis document be like say e fair.',
    checklistTitle: 'Before you sign or pay',
    remaining: (n: number) => (n === 1 ? '1 small tin still dey below to check' : `${n} small tins still dey below to check`),
  },
  flagsTitle: 'Tins to check',
  flagsCount: (n: number) => (n === 1 ? '1 tin' : `${n} tins`),
  noFlags: 'We no see anytin to flag for dis document.',
  severity: { high: 'High risk', medium: 'Medium risk', low: 'Low risk' },
  quoteLabel: 'From your document',
  quoteMissing: 'We no see am for your document',
  showMore: 'Show more',
  showLess: 'Show less',
  whyItMatters: 'Why e matter',
  checklistTitle: 'Confirm before you pay',
  checklistIntro: 'Tick each step as you do am. We no dey save di ticks.',
  checklistProgress: (done: number, total: number) => `${done} for ${total} don finish`,
  noChecklist: 'No extra checks for dis document. But still confirm di details yourself before you pay.',
  copySummary: 'Copy summary',
  analyseAnother: 'Check anoda document',
  copied: 'Summary don copy',
  copyFailed: 'E no copy. Select di text and copy am yourself.',
  langSwitchFailed: 'We no fit change di language. Try again.',
  loadingExplanation: 'E dey load di explanation…',

  errors: {
    unreadable: {
      title: 'E too blur to read',
      body: 'We no fit read di words for dis photo.',
      tip: 'Put di paper for flat place wey get better light, then snap am again.',
      action: 'Snap am again',
      secondary: 'Upload anoda file',
    },
    wrongDoc: {
      titleTenancy: 'Dis one no resemble tenancy agreement',
      titleSale: 'Dis one no resemble receipt of sale or deed',
      body: 'Check say you choose di correct document type, or upload anoda file.',
      changeType: 'Change document type',
      changeFile: 'Upload anoda file',
    },
    rateLimited: {
      title: 'Too many requests',
      body: 'Too many requests. Abeg wait small, then try again.',
      wait: (time: string) => `You fit try again in ${time}.`,
      action: 'Try again',
    },
    server: {
      title: 'Something spoil for our side.',
      body: 'No be your fault. Your file still dey, so you fit try again.',
      action: 'Try again',
    },
    expired: {
      title: 'Dis result don expire',
      body: 'Dis result don expire. Abeg upload di document again.',
      action: 'Upload am again',
    },
    timeout: {
      title: 'E take too long.',
      body: 'Di check no finish on time. Your file still dey.',
      retry: 'Try again',
      cancel: 'Cancel',
    },
    network: {
      title: 'Connection don cut',
      body: 'We no fit reach ReadAm. Check your network and try again.',
      action: 'Try again',
    },
  },
  startOver: 'Start again',

  notFoundTitle: 'We no see dis page',
  notFoundBody: 'Dis page no dey. Dem fit don move am, or di link no correct.',
  notFoundAction: 'Go ReadAm',

  howTitle: 'How ReadAm dey work',
  howSteps: [
    { title: 'Choose your paper', body: 'Tell us if na tenancy agreement, or receipt or deed of sale.' },
    { title: 'Snap or upload am', body: 'Snap clear photo of every page, or upload PDF. We no dey save am.' },
    { title: 'Read before you sign', body: 'See simple summary, di risks, and wetin to check before you pay.' },
  ],
  howDismiss: 'I don understand',

  toastDismiss: 'Close dis message',
  fileSize: { bytes: 'bytes', kb: 'KB', mb: 'MB' },

  copy: {
    heading: 'ReadAm summary',
    details: 'Details',
    quote: 'Quote',
  },

  landing: {
    navCta: 'Check paper',
    eyebrow: 'For people wey dey rent or buy for Nigeria',
    heroTitleA: 'Read am before you',
    heroTitleB: 'sign am.',
    heroBody:
      'Snap your tenancy agreement or receipt of sale. ReadAm go explain am for simple English or Pidgin, mark di parts wey get wahala, and tell you wetin to check before you pay.',
    heroCta: 'Check your paper',
    heroSecondary: 'See how e dey work',
    heroTrust: ['You no need sign up', 'We no dey save your document', 'Answer no pass one minute'],
    paper: {
      ariaLabel:
        'Example: ReadAm dey read tenancy agreement, e mark di rent clause as high risk, di caution fee clause as medium risk, and e talk say notice period no dey.',
      scanning: 'E dey read…',
      done: 'E don finish',
      notes: [
        { severity: 'high', title: 'Rent fit change anytime' },
        { severity: 'medium', title: 'Refund no clear' },
      ],
      missing: 'Notice period no dey dis paper',
      noWitness: 'No witness',
      stamp: 'Read am',
    },
    marqueeLabel: 'Words wey we dey flag',
    finePrintTitle: 'Di paper talk one tin. E mean anoda tin.',
    finePrintBody: 'ReadAm dey change legal words to simple words, and e go show you di exact line wey e dey talk about.',
    finePrintSays: 'Di paper talk',
    finePrintMeans: 'Wetin e mean',
    finePrint: [
      {
        tag: 'Tenancy',
        quote: 'The Landlord reserves the right to review the rent at any time, at the Landlord’s sole discretion.',
        mark: 'at any time',
        meaning: 'Landlord fit increase your rent even after you don pay for two years.',
      },
      {
        tag: 'Tenancy',
        quote: 'The caution deposit shall be refunded subject to the condition of the premises.',
        mark: 'subject to the condition',
        meaning: 'No date, no list. Na only landlord go decide if you go collect your deposit back.',
      },
      {
        tag: 'Land sale',
        quote: 'Received the sum of ₦4,500,000 being full payment for the plot of land situated at Ikota.',
        mark: 'full payment',
        meaning: 'Dis one show say you pay. E no show say di land na di seller own.',
      },
    ],
    howTitle: 'How e dey work',
    howBody: 'Three steps. No account, no form.',
    getTitle: 'Wetin you go get',
    gets: [
      {
        title: 'Simple summary',
        body: 'Who di people be, di property, di money, how long, and di important dates, for simple words.',
      },
      {
        title: 'Risk flags, with proof',
        body: 'Every flag dey show di exact words from your paper, how serious e be, and why e matter.',
      },
      {
        title: 'Checklist before you pay',
        body: 'Steps wey you fit take with di landlord, di seller, lawyer or land registry.',
      },
    ],
    example: {
      flagTitle: 'Landlord fit change rent anytime wey e like',
      flagBody: 'Landlord fit increase rent even after you don pay two years upfront.',
    },
    langTitle: 'For English or Pidgin',
    langBody: 'Change language anytime, even after your result don ready. Same paper, same flags, for di words wey you understand well.',
    privacyTitle: 'Your paper na your business',
    privacyPoints: ['We no dey keep your file or your result.', 'Your paper no dey save for your phone.', 'No account, no phone number, no email.'],
    privacyCaption: 'Once you comot, e don go',
    faqTitle: 'Questions',
    faqs: [
      {
        q: 'Dis one na legal advice?',
        a: 'No. ReadAm dey help you understand your paper and ask better questions. E fit miss some tins or read photo wrong, so check di important details with lawyer or land registry before you pay.',
      },
      {
        q: 'Which paper e fit read?',
        a: 'Tenancy agreement (for house, flat, room or shop) and receipt of sale or deed (for land or house).',
      },
      {
        q: 'Wetin I need?',
        a: `Clear photo or PDF of di paper. JPG, PNG or PDF, no pass ${MAX_FILE_MB} MB and ${MAX_PAGES} pages. You fit add plenty photos, one for each page. Put di paper for flat place wey get better light.`,
      },
      {
        q: 'How long e dey take?',
        a: 'E no dey pass one minute.',
      },
      {
        q: 'Wetin dey happen to my document?',
        a: 'We dey use am only to write your explanation. We no dey keep di file or di result. Once you comot or start again, e don go.',
      },
    ],
    finalTitle: 'You wan pay? Read am first.',
    finalBody: 'E go take one minute. E fit save you one year rent.',
    finalCta: 'Check your paper now',
    badge: 'READ AM BEFORE YOU SIGN AM • CHECK BEFORE YOU PAY • ',
    footer: 'ReadAm dey explain property paper for simple words. E no be law firm.',
  },
};

export const STRINGS: Record<Lang, Strings> = { en, pcm };

export interface I18nValue {
  lang: Lang;
  t: Strings;
}

export const I18nContext = createContext<I18nValue>({ lang: 'en', t: en });

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}

export function htmlLang(lang: Lang): string {
  return lang === 'pcm' ? 'pcm' : 'en';
}
