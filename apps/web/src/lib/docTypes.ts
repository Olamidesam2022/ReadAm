import { FileSignature, House, Landmark, Map as MapIcon, type LucideIcon } from 'lucide-react';
import type { DocType } from '../api/schemas';

interface DocTypeConfig {
  type: DocType;
  Icon: LucideIcon;
  /** Offered in "One document" mode. All types are offered in "Compare documents" mode. */
  single: boolean;
}

/** The one list of document types. Titles and descriptions are in i18n under `docTypes`. */
export const DOC_TYPES: readonly DocTypeConfig[] = [
  { type: 'tenancy', Icon: House, single: true },
  { type: 'sale', Icon: Landmark, single: true },
  { type: 'survey_plan', Icon: MapIcon, single: false },
  { type: 'authority_letter', Icon: FileSignature, single: false },
];

export function docTypeConfig(type: DocType): DocTypeConfig {
  return DOC_TYPES.find((entry) => entry.type === type) ?? (DOC_TYPES[0] as DocTypeConfig);
}
