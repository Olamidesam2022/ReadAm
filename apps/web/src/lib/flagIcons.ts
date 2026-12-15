import {
  Banknote,
  CalendarClock,
  DoorOpen,
  FileText,
  KeyRound,
  MapPin,
  PenLine,
  PiggyBank,
  Receipt,
  Repeat,
  Split,
  Stamp,
  UserCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

/** Decoration only: an icon chosen from words in the flag id, with a default for anything new. */
const TOPICS: ReadonlyArray<[RegExp, LucideIcon]> = [
  [/CONTRADICT/, Split],
  [/SIG|WITNESS/, PenLine],
  [/RECEIPT/, Receipt],
  [/ENTRY|EVICT|POSSESSION/, DoorOpen],
  [/DEPOSIT|CAUTION/, PiggyBank],
  [/ADVANCE|RENT|FEE|PRICE|PAY|AMOUNT|BALANCE/, Banknote],
  [/NOTICE|DATE|TERM|EXPIR/, CalendarClock],
  [/RENEW/, Repeat],
  [/REPAIR|STRUCTURAL|MAINTEN/, Wrench],
  [/PROPERTY|PLOT|BOUNDAR|LOCATION|SURVEY/, MapPin],
  [/TITLE|CONSENT|REGIST/, Stamp],
  [/CAPACITY|AUTHORITY|OWNER|SELLER|LANDLORD/, UserCheck],
  [/KEY/, KeyRound],
];

export const DEFAULT_FLAG_ICON: LucideIcon = FileText;

export function flagIcon(id: string): LucideIcon {
  const base = id.slice(id.lastIndexOf(':') + 1).toUpperCase();
  return TOPICS.find(([pattern]) => pattern.test(base))?.[1] ?? DEFAULT_FLAG_ICON;
}
