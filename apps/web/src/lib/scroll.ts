export function scrollToElement(element: HTMLElement, block: ScrollLogicalPosition): void {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ block, behavior: reduced ? 'auto' : 'smooth' });
}

/** Moves the page and the keyboard focus to a card. The card needs this id and tabIndex={-1}. */
export function jumpToCard(id: string): void {
  const card = document.getElementById(id);
  if (!card) return;
  card.focus({ preventScroll: true });
  scrollToElement(card, 'start');
}

export const flagCardId = (flagId: string) => `flag-card-${flagId}`;
export const comparisonCardId = (comparisonId: string) => `comparison-card-${comparisonId}`;
