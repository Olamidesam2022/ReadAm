import type { AnalyzeResponse, ExplainResponse, Flag, Severity } from '../api/schemas';

const SEVERITY_ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

/** High, then medium, then low. Flags of the same severity keep the API's order. */
export function sortFlags<T extends Pick<Flag, 'severity'>>(flags: readonly T[]): T[] {
  return flags
    .map((flag, index) => ({ flag, index }))
    .sort((a, b) => SEVERITY_ORDER[a.flag.severity] - SEVERITY_ORDER[b.flag.severity] || a.index - b.index)
    .map(({ flag }) => flag);
}

type FlagTranslations = ReadonlyMap<string, ExplainResponse['flags'][number]>;

export function flagTranslations(explanation: ExplainResponse): FlagTranslations {
  return new Map(explanation.flags.map((f) => [f.id, f]));
}

export function translateFlag(flag: Flag, byId: FlagTranslations): Flag {
  const translated = byId.get(flag.id);
  if (!translated) return flag;
  // Use only translated text, so one card never mixes two languages.
  const merged: Flag = {
    id: flag.id,
    severity: flag.severity,
    quote: flag.quote,
    missing: flag.missing,
    title: translated.title,
    explanation: translated.explanation,
  };
  if (translated.whyItMatters !== undefined) merged.whyItMatters = translated.whyItMatters;
  return merged;
}

export function applyExplanation(base: AnalyzeResponse, explanation: ExplainResponse | undefined): AnalyzeResponse {
  if (!explanation) return base;
  const byId = flagTranslations(explanation);
  const dateLabels = new Map(explanation.keyDates?.map((d) => [d.id, d.label]));
  return {
    ...base,
    summary: explanation.summary,
    flags: base.flags.map((flag) => translateFlag(flag, byId)),
    checklist: explanation.checklist,
    ...(base.keyDates ? { keyDates: base.keyDates.map((d) => ({ ...d, label: dateLabels.get(d.id) ?? d.label })) } : {}),
  };
}

export function explanationOf(result: AnalyzeResponse): ExplainResponse {
  return {
    summary: result.summary,
    flags: result.flags.map(({ id, title, explanation, whyItMatters }) => ({
      id,
      title,
      explanation,
      ...(whyItMatters !== undefined ? { whyItMatters } : {}),
    })),
    checklist: result.checklist,
    ...(result.keyDates ? { keyDates: result.keyDates.map(({ id, label }) => ({ id, label })) } : {}),
  };
}
