export function scrollToElement(element: HTMLElement, block: ScrollLogicalPosition): void {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ block, behavior: reduced ? 'auto' : 'smooth' });
}

export function jumpToCard(id: string): void {
  const card = document.getElementById(id);
  if (!card) return;
  card.focus({ preventScroll: true });
  scrollToElement(card, 'start');
}

export const flagCardId = (flagId: string) => `flag-card-${flagId}`;
export const comparisonCardId = (comparisonId: string) => `comparison-card-${comparisonId}`;
