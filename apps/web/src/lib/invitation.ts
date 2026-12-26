/**
 * An invitation arrives after the `#`, where the app's own addresses also are. It is taken out before
 * the router looks, so that it is neither treated as an address nor left in the browser's history.
 * It is kept for this tab only, so that a reload while joining doesn't lose it.
 */
const KEY = 'score-invitation';

export function takeInvitation(): boolean {
  const fragment = location.hash.slice(1);
  if (!fragment || fragment.startsWith('/')) return false;
  sessionStorage.setItem(KEY, fragment);
  history.replaceState(history.state, '', `${location.pathname}${location.search}#/join`);
  return true;
}
export const pendingInvitation = (): string | null => sessionStorage.getItem(KEY);
export const setInvitation = (text: string): void => sessionStorage.setItem(KEY, text);
export const clearInvitation = (): void => sessionStorage.removeItem(KEY);
