import { guideForPlace, type GuideSectionId } from '../content/registryGuides';
import { GUIDE_HREF } from './routes';

const TOPICS: ReadonlyArray<[RegExp, GuideSectionId]> = [
  [/governor['’]?s?['’]?\s+consent/i, 'governors-consent'],
  [/survey(?:or)?[\s-]*general/i, 'survey-plan'],
  [/land registry|land registries/i, 'land-search'],
];

export function guideLinkFor(text: string, place: string | null): { href: string; section: GuideSectionId } | null {
  const topic = TOPICS.find(([pattern]) => pattern.test(text));
  if (!topic) return null;
  const state = guideForPlace(place);
  return { href: `${GUIDE_HREF}${state ? `/${state.slug}` : ''}#${topic[1]}`, section: topic[1] };
}
