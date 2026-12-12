import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { ListPosition } from '@/modules/competitions/competition-results';
import { useLocation, useNavigationType } from 'react-router';

const Destinations = createContext<ReadonlyMap<string, string>>(new Map());
export const CompetitionViews = createContext<Map<string, ListPosition> | null>(null);

/** Remember list views, not one-shot actions such as opening an editor or a detail. */
function listUrl(path: string, search: string) {
  const params = new URLSearchParams(search);
  params.delete('detail');
  params.delete('course');
  params.delete('add');
  return params.size ? `${path}?${params}` : path;
}

export function useDestination() {
  const destinations = useContext(Destinations);
  return (path: string, group?: string) => destinations.get(group ?? path) ?? path;
}

/** Keep this state local to the authenticated workspace. Anchor links are handled by their target pages. */
export function WorkspaceNavigation({ children }: { children: ReactNode }) {
  const { pathname, search, hash, state } = useLocation();
  const navigation = useNavigationType();
  const views = useRef(new Map<string, string>());
  const positions = useRef(new Map<string, number>());
  const [competitionViews] = useState(() => new Map<string, ListPosition>());
  const url = listUrl(pathname, search);
  const restore = navigation === 'POP' || state?.restoreView;
  const scrollKey = pathname === '/app/competitions' ? url : pathname;

  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => { history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    if (!new URLSearchParams(search).has('detail')) {
      views.current.set(pathname, url);
      if (pathname.startsWith('/app/academic') || pathname === '/app/recommendation') views.current.set('academic', url);
      if (pathname.startsWith('/app/competitions') || pathname === '/app/teams') views.current.set('competitions', url);
    }
  }, [pathname, search, hash, url]);

  useLayoutEffect(() => {
    const positionsByUrl = positions.current;
    const top = restore ? positionsByUrl.get(scrollKey) ?? 0 : 0;
    if (!restore) positionsByUrl.delete(scrollKey);
    let observer: ResizeObserver | undefined;
    function stopRestoring() { observer?.disconnect(); observer = undefined; }
    function move() {
      window.scrollTo(0, top);
      if (window.scrollY >= top - 1) stopRestoring();
    }
    // Async lists can be shorter than the saved position until their next page arrives.
    if (top > 0 && !hash) {
      observer = new ResizeObserver(move);
      observer.observe(document.body);
    }
    if (!hash) move();
    const timer = window.setTimeout(stopRestoring, 4000);
    window.addEventListener('touchstart', stopRestoring, { passive: true });
    window.addEventListener('wheel', stopRestoring, { passive: true });
    window.addEventListener('keydown', stopRestoring);
    return () => {
      window.clearTimeout(timer);
      stopRestoring();
      window.removeEventListener('touchstart', stopRestoring);
      window.removeEventListener('wheel', stopRestoring);
      window.removeEventListener('keydown', stopRestoring);
    };
    // Query-only changes (typing, filtering, opening a sheet) must not reset the list.
  }, [pathname, hash]);

  // A filter edit changes the storage key but must not scroll the search field out of view.
  useLayoutEffect(() => {
    const remember = () => positions.current.set(scrollKey, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [scrollKey]);

  return <Destinations.Provider value={views.current}>
    <CompetitionViews.Provider value={competitionViews}>{children}</CompetitionViews.Provider>
  </Destinations.Provider>;
}
