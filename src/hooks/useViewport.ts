import { useEffect, useState } from 'react';

function checkMedia(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

/**
 * Resize- and orientation-aware media query hook with proper event cleanup.
 * Used so mismatched desktop/mobile ad iframes are never mounted or fetched
 * in the DOM behind CSS `display: none`.
 */
export function useMediaQuery(query: string, ssrDefault = false): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined') return ssrDefault;
    return checkMedia(query);
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mql = window.matchMedia(query);
    const sync = () => setMatches(mql.matches);
    sync();

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', sync);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(sync);
    }
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);

    return () => {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', sync);
      } else if (typeof mql.removeListener === 'function') {
        mql.removeListener(sync);
      }
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, [query]);

  return matches;
}
