/**
 * An invitation's link. The invitation follows the `#`, so a browser never sends it to the server.
 * The strand's name may follow it after a `~`, so that the app can say what is being joined.
 */
const SITE = 'https://sereus.org/score/invite';
export const APP_SCHEME = 'sereus-score';

/** Bytes of a JavaScript string as UTF-8, percent-encoded. `~` is escaped too: it is the separator. */
const encodeName = (name: string): string => encodeURIComponent(name).replace(/~/g, '%7E');

export const buildInviteLink = (invitation: string, strandName?: string): string =>
  `${SITE}#${invitation}${strandName ? `~${encodeName(strandName)}` : ''}`;

export interface InviteLink {
  invitation: string;
  strandName?: string;
}

/** Reads a link in any form the app may be handed, or a bare invitation. Null if it is neither. */
export function parseInviteLink(text: string): InviteLink | null {
  const trimmed = text.trim();
  let rest: string | undefined;
  if (trimmed.startsWith(`${APP_SCHEME}://invite/`)) {
    // The site percent-encodes everything after the `#` once more for this form.
    try { rest = decodeURIComponent(trimmed.slice(`${APP_SCHEME}://invite/`.length)); } catch { return null; }
  } else if (/^https:\/\/sereus\.org\/score\/invite\/?#/.test(trimmed)) {
    rest = trimmed.slice(trimmed.indexOf('#') + 1);
  } else {
    rest = trimmed;
  }
  const [invitation = '', name] = rest.split('~');
  if (!/^[A-Za-z0-9_-]{40,}={0,2}$/.test(invitation)) return null;
  try {
    return name ? { invitation, strandName: decodeURIComponent(name) } : { invitation };
  } catch {
    return { invitation };
  }
}
