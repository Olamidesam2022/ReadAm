import type { MessageChannel } from '../api/schemas';

export const SMS_LIMIT = 160;
const SMS_PART = 153;

export function smsParts(text: string): number {
  return text.length <= SMS_LIMIT ? 1 : Math.ceil(text.length / SMS_PART);
}

export function messageHref(channel: MessageChannel, subject: string, body: string): string {
  const text = encodeURIComponent(body);
  switch (channel) {
    case 'whatsapp':
      return `https://wa.me/?text=${text}`;
    case 'sms':
      return `sms:?&body=${text}`; // "?&" is understood by both iPhone and Android
    case 'email':
      return `mailto:?subject=${encodeURIComponent(subject)}&body=${text.replace(/%0A/g, '%0D%0A')}`;
  }
}
