import { useSyncExternalStore } from 'react';

const get = () => window.location.hash.replace(/^#/, '') || '/';
export function useRoute() {
  return useSyncExternalStore(
    (f) => {
      window.addEventListener('hashchange', f);
      return () => window.removeEventListener('hashchange', f);
    },
    get,
  );
}
export function go(path: string) {
  if (get() === path) return;
  window.location.hash = path;
  window.scrollTo({ top: 0 });
}
