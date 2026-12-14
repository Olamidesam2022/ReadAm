const BASE = import.meta.env.BASE_URL;

export const HOME_HREF = BASE;
export const CHECK_HREF = `${BASE}check`;
export const GUIDE_HREF = `${BASE}registry-guide`;

export type Route = { name: 'landing' | 'check' | 'notFound' } | { name: 'guide'; state: string | null };

export function getRoute(): Route {
  const path = window.location.pathname.replace(/\/index\.html$/, '/');
  if (path === BASE || `${path}/` === BASE) return { name: 'landing' };
  const clean = path.replace(/\/$/, '');
  if (clean === CHECK_HREF) return { name: 'check' };
  if (clean === GUIDE_HREF) return { name: 'guide', state: null };
  if (clean.startsWith(`${GUIDE_HREF}/`)) {
    const state = clean.slice(GUIDE_HREF.length + 1);
    if (!state.includes('/')) return { name: 'guide', state };
  }
  return { name: 'notFound' };
}
