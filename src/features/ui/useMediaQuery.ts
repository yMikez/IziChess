import { useCallback, useSyncExternalStore } from 'react';

/** Os mesmos pontos de quebra do tema (style.css): compact < 760 · half 760–1099 · full ≥ 1100. */
export const HALF_QUERY = '(min-width: 760px)';
export const FULL_QUERY = '(min-width: 1100px)';
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Acompanha uma media query. Para quando o layout muda de estrutura, não só de estilo. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
