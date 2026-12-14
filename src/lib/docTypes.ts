import { FileSignature, House, Landmark, Map as MapIcon, type LucideIcon } from 'lucide-react';
import type { DocType } from '../api/schemas';
import type { SummaryFieldKey } from './results';

interface DocTypeConfig {
  type: DocType;
  Icon: LucideIcon;
  /** Offered in "One document" mode. All types are offered in "Compare documents" mode. */
  single: boolean;
  /** Rows shown in the summary table, in order. */
  fieldKeys: SummaryFieldKey[];
}

/** The one list of document types. Titles and descriptions are in i18n under `docTypes`. */
export const DOC_TYPES: readonly DocTypeConfig[] = [
  { type: 'tenancy', Icon: House, single: true, fieldKeys: ['parties', 'property', 'amount', 'duration', 'keyDates'] },
  { type: 'sale', Icon: Landmark, single: true, fieldKeys: ['parties', 'property', 'amount', 'keyDates'] },
  { type: 'survey_plan', Icon: MapIcon, single: false, fieldKeys: ['parties', 'property', 'keyDates'] },
  { type: 'authority_letter', Icon: FileSignature, single: false, fieldKeys: ['parties', 'property', 'keyDates'] },
];

export function docTypeConfig(type: DocType): DocTypeConfig {
  return DOC_TYPES.find((entry) => entry.type === type) ?? (DOC_TYPES[0] as DocTypeConfig);
}
