const EVENT = 'stayiv:sidebar-hidden';

/** Folds the app menu for a page that needs the room. The person's own choice comes back after. */
export function setSidebarHidden(hidden: boolean) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: hidden }));
}

export function onSidebarHidden(listener: (hidden: boolean) => void): () => void {
  const handle = (e: Event) => listener((e as CustomEvent<boolean>).detail);
  window.addEventListener(EVENT, handle);
  return () => window.removeEventListener(EVENT, handle);
}
