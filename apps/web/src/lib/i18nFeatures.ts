import type { KeyDateStatus } from './keyDates';
import type { DocSlotError, CompareFormError } from '../state/compareFlow';
import type { GuideSectionId } from '../content/registryGuides';
import type { MessageChannel, MessageRecipient, MessageTone, Severity } from '../api/schemas';
import type { RiskLevel } from './risk';
import { RISK_RULES } from './riskRules';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface RiskText {
  title: string;
  next: string;
}

const { stop: STOP, caution: CAUTION, unreadable: UNREADABLE } = RISK_RULES;
const SEVERITY_WORD: Record<Severity, string> = { high: 'High', medium: 'Medium', low: 'Low' };

export const featuresEn = {
  // Wording rules: never say a document is legal, illegal, valid, invalid or fraudulent, and never
  // that it is safe to sign. "No major red flags" always comes with the reminder to verify.
  risk: {
    label: 'Overall risk level',
    levels: {
      stop: { title: 'Do not pay yet', next: 'Get these cleared before you pay or sign.' },
      caution: { title: 'Proceed with caution', next: 'Ask about these issues first.' },
      clear: { title: 'No major red flags', next: 'Still read every clause and verify at the land registry.' },
      unreadable: { title: 'Could not fully read this document', next: 'Retake the photo or check the details against your original.' },
    } as Record<RiskLevel, RiskText>,
    reasons: {
      critical: '1 very serious high-risk issue found.',
      issues: (high: number, medium: number) => {
        if (high > 0 && medium > 0) return `${high} high-risk and ${plural(medium, 'medium issue', 'medium issues')} found.`;
        return high > 0
          ? `${plural(high, 'high-risk issue', 'high-risk issues')} found.`
          : `${plural(medium, 'medium issue', 'medium issues')} found.`;
      },
      clear: 'No high-risk issues found.',
      hardToRead: 'Some parts were too hard to read.',
      manyMissing: 'Many of the main details could not be found.',
    },
    compareUnreadable: {
      title: 'Could not fully read these documents',
      next: 'Retake the photos or check the details against your originals.',
    } as RiskText,
    compareReasons: {
      mismatches: (n: number, docs: number) => `${plural(n, 'mismatch', 'mismatches')} found across ${docs} documents.`,
      noMismatches: 'No mismatches found.',
      notCompared: 'We could not compare enough details to say if these documents agree.',
      inDocuments: (high: number, medium: number) =>
        `But the documents have ${high > 0 ? plural(high, 'high-risk issue', 'high-risk issues') : plural(medium, 'medium issue', 'medium issues')}.`,
      unreadable: (n: number, docs: number) => `${n} of ${docs} documents could not be fully read.`,
    },
    countsLabel: 'Issues by how serious they are',
    count: (n: number, severity: Severity) => `${n} ${SEVERITY_WORD[severity]}`,
    countLabel: (count: string) => `${count}. Go to the first one.`,
    howButton: 'How is this decided?',
    howTitle: 'How we choose the risk level',
    rules: (compare: boolean) => [
      {
        name: 'Do not pay yet',
        text:
          `${STOP.highFlags} or more high-risk issues. Or just 1, if it is about who may sell, the title document, or a missing seller or landlord signature.` +
          (compare ? ' Also when a high-risk detail does not match between the documents.' : ''),
      },
      {
        name: 'Proceed with caution',
        text: `1 high-risk issue, or ${CAUTION.mediumFlags} or more medium ones.${compare ? ' Also when any detail does not match.' : ''}`,
      },
      {
        name: 'No major red flags',
        text: 'None of the above. We can still miss things, so read every clause and verify at the land registry.',
      },
      {
        name: 'Could not fully read',
        text: compare
          ? `A document was too hard to read, more than ${UNREADABLE.maxEmptyFields} of its main details are missing, or there was nothing to compare. This comes before the other levels.`
          : `The document was too hard to read, or more than ${UNREADABLE.maxEmptyFields} of the main details are missing. This comes before the other levels.`,
      },
    ],
    notLegal: 'This is a risk level based on the issues found. It is not a legal opinion.',
  },

  pwa: {
    install: 'Install app',
    iosTitle: 'Install ReadAm on your phone',
    iosIntro: 'Tap the Share button, then Add to Home Screen.',
    iosSteps: ['Tap the Share button in Safari.', 'Scroll down and tap “Add to Home Screen”.', 'Tap “Add”.'] as readonly string[],
    updateReady: 'A new version is available',
    updateReadyWithWork: 'A new version is available. Refreshing clears what is on this page.',
    refresh: 'Refresh',
    refreshing: 'Updating ReadAm…',
  },

  message: {
    draftOne: 'Draft a message',
    draftAllHigh: 'Draft one message for all high-risk flags',
    title: 'Draft a message',
    intro: 'Choose who it is for. You can edit the message before you send it.',
    about: 'About',
    includeLegend: 'Points to include',
    recipientLegend: 'Who is it for?',
    recipients: { landlord: 'Landlord', seller: 'Seller', agent: 'Agent', other: 'Other' } as Record<MessageRecipient, string>,
    channelLegend: 'How will you send it?',
    channels: { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' } as Record<MessageChannel, string>,
    toneLegend: 'Tone',
    tones: { polite: 'Polite', firm: 'Firm' } as Record<MessageTone, string>,
    langLegend: 'Message language',
    subject: 'Subject',
    body: 'Message',
    characters: (n: number) => plural(n, 'character', 'characters'),
    smsParts: (n: number) => plural(n, 'message', 'messages'),
    writing: 'Writing your message…',
    rewriting: 'Updating your message…',
    ready: 'Your message is ready.',
    copy: 'Copy',
    copied: 'Message copied',
    copyFailed: 'Could not copy. Select the message and copy it manually.',
    open: { whatsapp: 'Open in WhatsApp', sms: 'Open in SMS', email: 'Open in email' } as Record<MessageChannel, string>,
    replaceTitle: 'Replace your edits?',
    replaceBody: 'A new message will be written and your changes will be lost.',
    replace: 'Replace my edits',
    keep: 'Keep my edits',
    error: 'Could not draft the message. Try again.',
    retry: 'Retry',
    offline: 'You are offline. Connect to the internet to draft a message.',
    noneSelected: 'Choose at least one point to write about.',
    privacy: 'The message is not saved. Nothing is sent until you send it yourself.',
  },

  pdf: {
    button: 'Download summary for a lawyer',
    title: 'Summary for a lawyer',
    intro: 'A short PDF of this result to share with a lawyer. Your original document is not included.',
    notesLabel: 'Notes for the lawyer (optional)',
    notesCount: (n: number, max: number) => `${n} of ${max} characters`,
    nameLabel: 'Your name (optional)',
    discard: 'Your notes and name are only used in this PDF. They are not saved.',
    download: 'Download PDF',
    generating: 'Creating PDF…',
    print: 'Print',
    share: 'Share',
    success: 'Summary downloaded',
    failure: 'Could not create the PDF. Try again.',
    shareFailed: 'Could not share the PDF. Download it instead.',
    docTitle: 'Document summary',
    date: 'Date',
    documentType: 'Document type',
    preparedFor: 'Prepared for',
    details: 'Summary details',
    notes: 'Notes from the reader',
    severityLabel: 'Severity',
    footer: 'Prepared with ReadAm. Information only, not legal advice. The original document is not included.',
    page: (n: number, total: number) => `Page ${n} of ${total}`,
  },

  dates: {
    title: 'Key dates',
    empty: 'No dates found in this document.',
    note: 'Check these dates against your original document.',
    status: {
      upcoming: 'Upcoming',
      dueSoon: 'Due soon',
      overdue: 'Overdue',
      past: 'Past',
      unclear: 'Date unclear',
    } as Record<KeyDateStatus, string>,
    relative: (days: number) => {
      if (days === 0) return 'today';
      if (days === 1) return 'tomorrow';
      if (days === -1) return 'yesterday';
      return days > 0 ? `in ${days} days` : `${-days} days ago`;
    },
    onPaper: 'Your document says:',
    add: 'Add to calendar',
    addLabel: (label: string) => `Add to calendar: ${label}`,
    addAll: 'Add all to calendar',
    description: 'From your ReadAm summary. Confirm against your original document.',
    success: (n: number): string => (n === 1 ? 'Calendar file downloaded. Open it to add the date.' : 'Calendar file downloaded. Open it to add the dates.'),
    failure: 'Could not create the calendar file. Try again.',
  },

  speech: {
    listen: 'Listen',
    listenTo: (title: string) => `Listen: ${title}`,
    listenAll: 'Listen to everything',
    stop: 'Stop',
    stopReading: (title: string) => `Stop reading: ${title}`,
    pause: 'Pause',
    resume: 'Resume',
    player: 'Read aloud player',
    speed: 'Speed',
    speedOption: (rate: number) => `${rate}x speed`,
    reading: 'Reading aloud',
    paused: 'Paused',
    finished: 'Finished reading',
    pidginNote: 'Voice quality may vary for Pidgin.',
    noVoice: 'No English voice was found on this device, so the default voice is used.',
    error: 'Could not read this aloud. Try again.',
  },

  guide: {
    footerLink: 'State land registry guide',
    newTab: 'opens in a new tab',
    seeGuide: 'See the guide',
    title: 'State registry guide',
    intro: 'Simple steps for checking land papers with a state office before you pay.',
    searchLabel: 'Search for a state',
    searchPlaceholder: 'e.g. Lagos',
    results: (n: number) => plural(n, 'state', 'states'),
    statesTitle: 'Choose a state',
    chooseFor: (section: string) => `Choose a state to go to “${section}”.`,
    noMatch: (query: string) => `No state matches “${query}”.`,
    notListed: "Not listed yet? Confirm requirements with your state's land registry.",
    stateTitle: (state: string) => `${state}: land registry guide`,
    stateIntro: 'General steps in plain words. This is information, not legal advice.',
    notFoundTitle: 'We do not have a guide for this state',
    allStates: 'All states',
    onThisPage: 'On this page',
    details: 'Details can change. Confirm with the office before you go.',
    notVerified: 'Last checked: not yet verified',
    lastChecked: (date: string) => `Last checked: ${date}`,
    contactTitle: 'Office details',
    contactFields: { address: 'Address', phone: 'Phone', website: 'Website', hours: 'Opening hours', fees: 'Fees' },
    contactMissing: 'Not added yet. Ask the office or a lawyer.',
    sections: {
      'land-search': 'Where to do an official land search',
      'survey-plan': 'How to confirm a survey plan',
      'governors-consent': "Governor's consent",
      documents: 'Documents to bring',
      'what-to-ask': 'What to ask for',
      'red-flags': 'Red flags to walk away from',
    } as Record<GuideSectionId, string>,
    checkPaper: 'Check a paper',
  },

  compare: {
    modeLegend: 'What do you want to do?',
    modes: { single: 'One document', compare: 'Compare documents' },
    headline: 'Compare papers for the same property.',
    intro: 'Add 2 to 4 documents about the same property. We check if the names, sizes and other details agree.',
    slotTitle: (n: number) => `Document ${n}`,
    typeLabel: 'Document type',
    typePlaceholder: 'Choose a type',
    typeError: 'Choose a type for this document.',
    formats: 'JPG, PNG or PDF, up to 10 MB each',
    removeSlot: (n: number) => `Remove document ${n}`,
    remove: 'Remove',
    addSlot: 'Add another document',
    maxSlots: 'You can compare up to 4 documents.',
    totalSize: (size: string) => `Total: ${size} of 25 MB`,
    submit: 'Compare documents',
    submitting: 'Uploading documents…',
    hint: 'Add at least 2 documents',
    incomplete: 'Finish or remove the document that is missing a type or a file.',
    duplicate: (a: number, b: number) =>
      `Documents ${a} and ${b} look like the same file. Comparing a paper with itself will not show any differences.`,
    cancelUpload: 'Cancel upload',
    slotErrors: {
      size: 'This file is over 10 MB. Choose a smaller file or retake the photo.',
      unreadable: 'We could not read this document. Retake the photo in good light, or upload a clearer copy.',
      wrong_doc: 'This does not look like the type you chose. Change the type or the file.',
      failed: 'We could not check this document. Try again or use another copy.',
    } as Record<DocSlotError, string>,
    formErrors: {
      too_many_files: 'You can compare up to 4 documents at a time. Remove one and try again.',
      total_size: 'Your documents are over 25 MB in total. Remove one or use smaller files.',
      type: 'One of these files is not supported. Use JPG, PNG or PDF.',
      size: 'One of these files is over 10 MB. Choose a smaller file.',
      pages: 'One of these PDFs has more than 4 pages. Upload only the pages that matter.',
      corrupt: 'We could not read one of these files. It may be damaged or in a format we do not support. Replace it and try again.',
    } as Record<CompareFormError, string>,

    processingTitle: 'Reading your documents',
    processingIntro: 'This can take a little longer than one document.',
    docStatus: { done: 'read', active: 'reading', pending: 'waiting' },
    comparingStage: 'Comparing documents',
    docAnnouncement: (n: number, total: number) => `Reading document ${n} of ${total}`,
    cancelledToast: 'Comparison cancelled. Your files are still selected.',
    cancelConfirmTitle: 'Cancel this comparison?',
    cancelConfirmBody: 'Your files will stay selected so you can try again.',
    cancelConfirm: 'Cancel comparison',

    resultsTitle: 'How your documents compare',
    partialBanner: (names: string) => `We could not read ${names}. The other results below are still usable, but the comparison is not complete.`,
    summaryTitle: 'Summary',
    comparisonsTitle: 'What to ask about',
    unverifiable: 'Could not check',
    matchLabel: 'Matches',
    matchesTitle: 'Matching details',
    matchesCount: (n: number) => plural(n, 'detail matches', 'details match'),
    tableCaption: (title: string) => `${title}: what each document says`,
    notFound: 'Not found',
    scrollHint: 'Swipe the table sideways to see every document.',
    documentsTitle: 'Each document',
    tabsLabel: 'Documents',
    docDetails: 'What this document says',
    tabProblem: 'could not be read',
    replace: 'Replace this document',
    again: 'Compare other documents',
    networkBody: 'We could not reach ReadAm. Check your connection, then try again.',
    serverBody: 'This was not your fault. Your files are still here, so you can try again.',
    timeoutBody: 'The comparison did not finish in time. Your files are still here.',
    expiredBody: 'This result has expired. Please upload the documents again.',
  },
};

export type FeatureStrings = typeof featuresEn;

export const featuresPcm: FeatureStrings = {
  risk: {
    label: 'How risky e be',
    levels: {
      stop: { title: 'No pay yet', next: 'Make dem clear dis tins before you pay or sign.' },
      caution: { title: 'Shine your eye', next: 'Ask about dis tins first.' },
      clear: { title: 'We no see any big red flag', next: 'Still read every clause and verify for di land registry.' },
      unreadable: { title: 'We no fit read dis document finish', next: 'Snap am again or check di details with your original.' },
    },
    reasons: {
      critical: 'We see 1 high-risk issue wey serious well well.',
      issues: (high: number, medium: number) => {
        if (high > 0 && medium > 0) return `We see ${high} high-risk and ${plural(medium, 'medium issue', 'medium issues')}.`;
        return high > 0
          ? `We see ${plural(high, 'high-risk issue', 'high-risk issues')}.`
          : `We see ${plural(medium, 'medium issue', 'medium issues')}.`;
      },
      clear: 'We no see any high-risk issue.',
      hardToRead: 'Some parts too hard to read.',
      manyMissing: 'We no see plenty of di main details.',
    },
    compareUnreadable: {
      title: 'We no fit read dis documents finish',
      next: 'Snap dem again or check di details with your originals.',
    },
    compareReasons: {
      mismatches: (n: number, docs: number) => `${plural(n, 'tin', 'tins')} no match for di ${docs} documents.`,
      noMismatches: 'We no see any tin wey no match.',
      notCompared: 'We no fit compare enough details to know if dis documents agree.',
      inDocuments: (high: number, medium: number) =>
        `But di documents get ${high > 0 ? plural(high, 'high-risk issue', 'high-risk issues') : plural(medium, 'medium issue', 'medium issues')}.`,
      unreadable: (n: number, docs: number) => `We no fit read ${n} of di ${docs} documents finish.`,
    },
    countsLabel: 'Di issues and how serious dem be',
    count: (n: number, severity: Severity) => `${n} ${SEVERITY_WORD[severity]}`,
    countLabel: (count: string) => `${count}. Go to di first one.`,
    howButton: 'How we take decide am?',
    howTitle: 'How we dey choose di risk level',
    rules: (compare: boolean) => [
      {
        name: 'No pay yet',
        text:
          `${STOP.highFlags} high-risk issues or more. Or only 1, if na about who fit sell, di title document, or seller or landlord wey never sign.` +
          (compare ? ' Also if one high-risk detail no match for di documents.' : ''),
      },
      {
        name: 'Shine your eye',
        text: `1 high-risk issue, or ${CAUTION.mediumFlags} medium ones or more.${compare ? ' Also if any detail no match.' : ''}`,
      },
      {
        name: 'We no see any big red flag',
        text: 'None of di ones wey dey up. We fit still miss some tins, so read every clause and verify for di land registry.',
      },
      {
        name: 'We no fit read am finish',
        text: compare
          ? `One document too hard to read, pass ${UNREADABLE.maxEmptyFields} of di main details no dey, or nothing dey to compare. Dis one dey come before di oda levels.`
          : `Di document too hard to read, or pass ${UNREADABLE.maxEmptyFields} of di main details no dey. Dis one dey come before di oda levels.`,
      },
    ],
    notLegal: 'Dis na risk level based on di issues wey we see. E no be legal opinion.',
  },

  pwa: {
    install: 'Install app',
    iosTitle: 'Put ReadAm for your phone',
    iosIntro: 'Tap di Share button, then Add to Home Screen.',
    iosSteps: ['Tap di Share button for Safari.', 'Scroll down and tap “Add to Home Screen”.', 'Tap “Add”.'],
    updateReady: 'New version don dey ready',
    updateReadyWithWork: 'New version don dey ready. If you refresh, wetin dey dis page go clear.',
    refresh: 'Refresh',
    refreshing: 'We dey update ReadAm…',
  },

  message: {
    draftOne: 'Write message',
    draftAllHigh: 'Write one message for all di high-risk flags',
    title: 'Write message',
    intro: 'Choose who you wan send am to. You fit change di message before you send am.',
    about: 'About',
    includeLegend: 'Tins to put inside',
    recipientLegend: 'Who you wan send am to?',
    recipients: { landlord: 'Landlord', seller: 'Seller', agent: 'Agent', other: 'Oda person' },
    channelLegend: 'How you go send am?',
    channels: { whatsapp: 'WhatsApp', sms: 'SMS', email: 'Email' },
    toneLegend: 'How e go sound',
    tones: { polite: 'Polite', firm: 'Firm' },
    langLegend: 'Message language',
    subject: 'Subject',
    body: 'Message',
    characters: (n: number) => plural(n, 'character', 'characters'),
    smsParts: (n: number) => plural(n, 'message', 'messages'),
    writing: 'We dey write your message…',
    rewriting: 'We dey change your message…',
    ready: 'Your message don ready.',
    copy: 'Copy',
    copied: 'Message don copy',
    copyFailed: 'E no copy. Select di message and copy am yourself.',
    open: { whatsapp: 'Open for WhatsApp', sms: 'Open for SMS', email: 'Open for email' },
    replaceTitle: 'Make we change wetin you write?',
    replaceBody: 'We go write new message, and di changes wey you make go loss.',
    replace: 'Change am',
    keep: 'Leave my own',
    error: 'We no fit write di message. Try again.',
    retry: 'Try again',
    offline: 'You no get network. Connect to internet before we fit write message.',
    noneSelected: 'Choose at least one tin wey you wan write about.',
    privacy: 'We no dey save di message. Nothing go send until you send am yourself.',
  },

  pdf: {
    button: 'Download summary for lawyer',
    title: 'Summary for lawyer',
    intro: 'Short PDF of dis result wey you fit give lawyer. Your original document no dey inside.',
    notesLabel: 'Wetin you wan tell di lawyer (if you like)',
    notesCount: (n: number, max: number) => `${n} for ${max} characters`,
    nameLabel: 'Your name (if you like)',
    discard: 'We dey use your note and name only for dis PDF. We no dey save am.',
    download: 'Download PDF',
    generating: 'We dey make di PDF…',
    print: 'Print',
    share: 'Share',
    success: 'Summary don download',
    failure: 'We no fit make di PDF. Try again.',
    shareFailed: 'We no fit share di PDF. Download am instead.',
    docTitle: 'Document summary',
    date: 'Date',
    documentType: 'Document type',
    preparedFor: 'Who e be for',
    details: 'Summary details',
    notes: 'Note from di reader',
    severityLabel: 'How serious',
    footer: 'Na ReadAm prepare am. Na information only, e no be legal advice. Di original document no dey inside.',
    page: (n: number, total: number) => `Page ${n} of ${total}`,
  },

  dates: {
    title: 'Important dates',
    empty: 'We no see any date for dis document.',
    note: 'Check dis dates with your original document.',
    status: { upcoming: 'E dey come', dueSoon: 'E don near', overdue: 'E don pass', past: 'Don pass', unclear: 'Date no clear' },
    relative: (days: number) => {
      if (days === 0) return 'today';
      if (days === 1) return 'tomorrow';
      if (days === -1) return 'yesterday';
      return days > 0 ? `${days} days remain` : `${-days} days don pass`;
    },
    onPaper: 'Your document talk say:',
    add: 'Add to calendar',
    addLabel: (label: string) => `Add to calendar: ${label}`,
    addAll: 'Add all to calendar',
    description: 'From your ReadAm summary. Confirm am with your original document.',
    success: (n: number) => (n === 1 ? 'Calendar file don download. Open am to add di date.' : 'Calendar file don download. Open am to add di dates.'),
    failure: 'We no fit make di calendar file. Try again.',
  },

  speech: {
    listen: 'Listen',
    listenTo: (title: string) => `Listen: ${title}`,
    listenAll: 'Listen to everytin',
    stop: 'Stop',
    stopReading: (title: string) => `Stop to dey read: ${title}`,
    pause: 'Pause',
    resume: 'Continue',
    player: 'Read aloud player',
    speed: 'Speed',
    speedOption: (rate: number) => `${rate}x speed`,
    reading: 'E dey read',
    paused: 'E don pause',
    finished: 'E don finish',
    pidginNote: 'Voice quality may vary for Pidgin.',
    noVoice: 'We no see English voice for dis device, so we dey use di normal voice.',
    error: 'We no fit read am out. Try again.',
  },

  guide: {
    footerLink: 'State land registry guide',
    newTab: 'e go open for new tab',
    seeGuide: 'See di guide',
    title: 'State registry guide',
    intro: 'Simple steps to take check land paper for state office before you pay.',
    searchLabel: 'Search for state',
    searchPlaceholder: 'e.g. Lagos',
    results: (n: number) => plural(n, 'state', 'states'),
    statesTitle: 'Choose state',
    chooseFor: (section: string) => `Choose state to go “${section}”.`,
    noMatch: (query: string) => `No state match “${query}”.`,
    notListed: 'You no see your state? Confirm wetin dem need for your state land registry.',
    stateTitle: (state: string) => `${state}: land registry guide`,
    stateIntro: 'General steps for simple words. Na information, e no be legal advice.',
    notFoundTitle: 'We never get guide for dis state',
    allStates: 'All states',
    onThisPage: 'Wetin dey dis page',
    details: 'Details fit change. Confirm with di office before you go.',
    notVerified: 'Last checked: dem never verify am',
    lastChecked: (date: string) => `Last checked: ${date}`,
    contactTitle: 'Office details',
    contactFields: { address: 'Address', phone: 'Phone', website: 'Website', hours: 'When dem dey open', fees: 'Fees' },
    contactMissing: 'E never dey here. Ask di office or lawyer.',
    sections: {
      'land-search': 'Where to do official land search',
      'survey-plan': 'How to confirm survey plan',
      'governors-consent': "Governor's consent",
      documents: 'Documents wey you go carry',
      'what-to-ask': 'Wetin to ask for',
      'red-flags': 'Red flags wey suppose make you comot',
    },
    checkPaper: 'Check paper',
  },

  compare: {
    modeLegend: 'Wetin you wan do?',
    modes: { single: 'One document', compare: 'Compare documents' },
    headline: 'Compare di papers for di same property.',
    intro: 'Add 2 to 4 documents about di same property. We go check if di names, di sizes and oda details agree.',
    slotTitle: (n: number) => `Document ${n}`,
    typeLabel: 'Document type',
    typePlaceholder: 'Choose type',
    typeError: 'Choose di type for dis document.',
    formats: 'JPG, PNG or PDF, no pass 10 MB each',
    removeSlot: (n: number) => `Remove document ${n}`,
    remove: 'Remove',
    addSlot: 'Add anoda document',
    maxSlots: 'You fit compare up to 4 documents.',
    totalSize: (size: string) => `Total: ${size} for 25 MB`,
    submit: 'Compare documents',
    submitting: 'We dey upload di documents…',
    hint: 'Add at least 2 documents',
    incomplete: 'Finish or remove di document wey no get type or file.',
    duplicate: (a: number, b: number) =>
      `Document ${a} and ${b} be like di same file. If you compare paper with itself, e no go show any difference.`,
    cancelUpload: 'Cancel upload',
    slotErrors: {
      size: 'Dis file pass 10 MB. Choose smaller file or snap di photo again.',
      unreadable: 'We no fit read dis document. Snap am again for better light, or upload clearer copy.',
      wrong_doc: 'Dis one no resemble di type wey you choose. Change di type or di file.',
      failed: 'We no fit check dis document. Try again or use anoda copy.',
    },
    formErrors: {
      too_many_files: 'You fit compare only 4 documents at once. Remove one and try again.',
      total_size: 'Your documents together pass 25 MB. Remove one or use smaller files.',
      type: 'We no dey accept one of dis files. Use JPG, PNG or PDF.',
      size: 'One of dis files pass 10 MB. Choose smaller file.',
      pages: 'One of dis PDFs get pass 4 pages. Upload only di pages wey matter.',
      corrupt: 'We no fit read one of dis files. E fit don spoil, or na format wey we no dey accept. Change am and try again.',
    },

    processingTitle: 'We dey read your documents',
    processingIntro: 'Dis one fit take small time pass one document.',
    docStatus: { done: 'don read', active: 'e dey read', pending: 'e dey wait' },
    comparingStage: 'We dey compare di documents',
    docAnnouncement: (n: number, total: number) => `We dey read document ${n} for ${total}`,
    cancelledToast: 'We don cancel am. Your files still dey.',
    cancelConfirmTitle: 'You wan cancel dis comparison?',
    cancelConfirmBody: 'Your files go still dey, so you fit try again.',
    cancelConfirm: 'Cancel am',

    resultsTitle: 'How your documents take compare',
    partialBanner: (names: string) => `We no fit read ${names}. You fit still use di oda results, but di comparison never complete.`,
    summaryTitle: 'Summary',
    comparisonsTitle: 'Wetin to ask about',
    unverifiable: 'We no fit check am',
    matchLabel: 'E match',
    matchesTitle: 'Details wey match',
    matchesCount: (n: number) => `${n} ${n === 1 ? 'detail' : 'details'} match`,
    tableCaption: (title: string) => `${title}: wetin each document talk`,
    notFound: 'We no see am',
    scrollHint: 'Swipe di table go side to see every document.',
    documentsTitle: 'Each document',
    tabsLabel: 'Documents',
    docDetails: 'Wetin dis document talk',
    tabProblem: 'we no fit read am',
    replace: 'Change dis document',
    again: 'Compare oda documents',
    networkBody: 'We no fit reach ReadAm. Check your connection, then try again.',
    serverBody: 'No be your fault. Your files still dey, so you fit try again.',
    timeoutBody: 'Di comparison no finish on time. Your files still dey.',
    expiredBody: 'Dis result don expire. Abeg upload di documents again.',
  },
};
