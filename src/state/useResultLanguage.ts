import { useCallback, useEffect, useRef, type Dispatch } from 'react';
import { getApi } from '../api';
import { toApiError } from '../api/errors';
import type { ExplainResponse, Lang } from '../api/schemas';
import { useToast } from '../components/Toast';
import { STRINGS } from '../lib/i18n';
import { saveLang } from '../lib/preferences';
import type { LangAction } from './flow';

interface TranslatableResult {
  base: { requestId: string };
  explanations: Partial<Record<Lang, ExplainResponse>>;
  lang: Lang;
  switchingTo: Lang | null;
}

/**
 * Switches a finished result to the other language. The screen language only
 * changes once the translated text is there, so the page never mixes the two.
 */
export function useResultLanguage(
  result: TranslatableResult | null,
  dispatch: Dispatch<LangAction>,
  uiLang: Lang,
  setUiLang: (lang: Lang) => void,
): (next: Lang) => void {
  const toast = useToast();
  const explainRef = useRef<AbortController | null>(null);

  const switchLanguage = useCallback(
    async (next: Lang) => {
      if (!result) return;
      if (result.explanations[next]) {
        dispatch({ type: 'LANG_SHOW_CACHED', lang: next });
        setUiLang(next);
        saveLang(next);
        return;
      }
      explainRef.current?.abort();
      const controller = new AbortController();
      explainRef.current = controller;
      dispatch({ type: 'LANG_SWITCH_START', lang: next });
      try {
        const api = await getApi();
        const explanation = await api.explain({ requestId: result.base.requestId, lang: next }, controller.signal);
        dispatch({ type: 'LANG_SWITCH_DONE', lang: next, explanation });
        setUiLang(next);
        saveLang(next);
      } catch (err) {
        if (controller.signal.aborted) return;
        const { failure } = toApiError(err);
        if (failure.kind === 'expired') {
          dispatch({ type: 'RESULT_EXPIRED', now: Date.now() });
          setUiLang(next);
          return;
        }
        dispatch({ type: 'LANG_SWITCH_FAILED' });
        setUiLang(result.lang);
        toast.show('error', STRINGS[result.lang].langSwitchFailed);
      }
    },
    [result, dispatch, setUiLang, toast],
  );

  useEffect(() => {
    if (result && result.lang !== uiLang && result.switchingTo === null) void switchLanguage(uiLang);
    // Only when a new result arrives.
  }, [result?.base.requestId]);

  const active = result !== null;
  useEffect(() => {
    if (!active) explainRef.current?.abort();
  }, [active]);
  useEffect(() => () => explainRef.current?.abort(), []);

  return useCallback((next: Lang) => void switchLanguage(next), [switchLanguage]);
}
