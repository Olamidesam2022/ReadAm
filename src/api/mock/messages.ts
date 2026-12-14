import type { Lang, MessageResponse, MessageTone } from '../schemas';
import type { MessageRequest } from '../transport';

/** What to ask about each flag. The wording only asks and requests; it never accuses. */
const ASKS: Record<string, Record<Lang, string>> = {
  't-rent-review': {
    en: 'Can the rent review clause be removed, or limited to the renewal date?',
    pcm: 'Una fit remove di rent review clause, or make e apply only when we wan renew?',
  },
  't-notice': {
    en: 'How much notice does each side give to end the tenancy? Please add it to the agreement.',
    pcm: 'How much notice each side go give before di tenancy end? Abeg add am to di agreement.',
  },
  't-caution': {
    en: 'When will the caution fee be refunded, and what can be deducted from it?',
    pcm: 'When una go return di caution fee, and wetin una fit remove from am?',
  },
  't-witness': {
    en: 'Can we add a space for a witness to sign?',
    pcm: 'We fit add space for witness to sign?',
  },
  't-repairs': {
    en: 'Can the repairs clause cover only damage that I cause?',
    pcm: 'Di repairs clause fit cover only damage wey I cause?',
  },
  'S-SELLER-CAPACITY': {
    en: 'Please share the document that shows your authority to sell for the family.',
    pcm: 'Abeg send di document wey show say di family allow you to sell.',
  },
  's-boundaries': {
    en: 'Please share the survey plan, with the size and boundaries of the plot.',
    pcm: 'Abeg send di survey plan, with di size and boundary of di plot.',
  },
  'S-TITLE-NOT-REFERENCED': {
    en: 'Please share a copy of the title document for the land, such as the C of O or deed.',
    pcm: 'Abeg send copy of di title document for di land, like C of O or deed.',
  },
  's-witness': {
    en: 'Can a witness for each side sign the receipt?',
    pcm: 'One witness for each side fit sign di receipt?',
  },
  'c-service': {
    en: 'How much is the yearly service charge? Please confirm it in writing.',
    pcm: 'How much be di service charge for one year? Abeg confirm am for writing.',
  },
  'c-renewal': {
    en: 'How will the rent be decided when the tenancy is renewed?',
    pcm: 'How una go take decide di rent when we wan renew?',
  },
  'p-amount': {
    en: 'Please confirm the rent amount in writing.',
    pcm: 'Abeg confirm di rent amount for writing.',
  },
  'p-tenant-sign': {
    en: 'Can we both sign the agreement with a witness present?',
    pcm: 'We two fit sign di agreement with witness?',
  },
  'p-margin': {
    en: 'Please type the handwritten note into the agreement, with the amount and the date.',
    pcm: 'Abeg type di handwritten note inside di agreement, with di amount and di date.',
  },
  'v-beacons': {
    en: 'Please share a clearer copy of the survey plan that shows the beacon numbers.',
    pcm: 'Abeg send clearer copy of di survey plan wey show di beacon numbers.',
  },
  'a-scope': {
    en: 'Please share a letter that says clearly that you can sell this land and receive payment.',
    pcm: 'Abeg send letter wey talk clear say you fit sell dis land and collect money.',
  },
};

interface Phrases {
  hello: string;
  intro: Record<MessageTone, string>;
  agent: string;
  end: Record<MessageTone, string>;
  smsIntro: Record<MessageTone, string>;
  smsEnd: Record<MessageTone, string>;
  subject: string;
  fallback: (title: string) => string;
}

const PHRASES: Record<Lang, Phrases> = {
  en: {
    hello: 'Good day,',
    intro: {
      polite: 'Thank you for the document. I have read it and would like to understand a few points before I go ahead:',
      firm: 'I have read the document. I need clear written answers to these points before I sign or pay:',
    },
    agent: 'Please pass these questions to the owner.',
    end: {
      polite: 'Could you please reply in writing when you can? Thank you for your help.',
      firm: 'Please reply in writing. I will wait for your answer before I take the next step. Thank you.',
    },
    smsIntro: { polite: 'Good day. Please can you help with this:', firm: 'Good day. Before I sign or pay, I need this in writing:' },
    smsEnd: { polite: 'Thank you.', firm: 'I will wait for your reply.' },
    subject: 'Questions about the property document',
    fallback: (title) => `Please explain this point: ${title}.`,
  },
  pcm: {
    hello: 'Good day,',
    intro: {
      polite: 'Thank you for di document. I don read am, and I wan understand some tins before I continue:',
      firm: 'I don read di document. I need clear answer for writing about dis tins before I sign or pay:',
    },
    agent: 'Abeg help me ask di owner dis questions.',
    end: {
      polite: 'Abeg reply me for writing when you get time. Thank you.',
      firm: 'Abeg reply me for writing. I go wait for your answer before I do di next tin. Thank you.',
    },
    smsIntro: { polite: 'Good day. Abeg help me with dis one:', firm: 'Good day. Before I sign or pay, I need dis one for writing:' },
    smsEnd: { polite: 'Thank you.', firm: 'I go wait for your reply.' },
    subject: 'Questions about di property document',
    fallback: (title) => `Abeg explain dis one: ${title}.`,
  },
};

/** Flags in a comparison have ids like "d1:S-TITLE-NOT-REFERENCED", so two documents of the same type stay apart. */
const baseId = (id: string) => id.replace(/^d\d+:/, '');

export function buildMessage(req: MessageRequest, titles: ReadonlyMap<string, string>): MessageResponse {
  const p = PHRASES[req.lang];
  const asks = req.flagIds.map((id) => ASKS[baseId(id)]?.[req.lang] ?? p.fallback(titles.get(id) ?? id));

  if (req.channel === 'sms') {
    return { subject: null, body: [p.smsIntro[req.tone], ...asks, p.smsEnd[req.tone]].join(' ') };
  }
  const list = asks.length === 1 ? asks[0] : asks.map((ask, i) => `${i + 1}. ${ask}`).join('\n');
  const paragraphs = [p.hello, p.intro[req.tone], list, ...(req.recipient === 'agent' ? [p.agent] : []), p.end[req.tone]];
  return { subject: req.channel === 'email' ? p.subject : null, body: paragraphs.join('\n\n') };
}
