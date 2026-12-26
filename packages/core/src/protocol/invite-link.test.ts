import { describe, expect, it } from 'vitest';
import { buildInviteLink, parseInviteLink } from './invite-link.js';

const invitation = 'eyJ0b2tlbiI6Imludml0ZS1KLWxlTlg0bVp6dDVydjRj_-';

describe('invitation links', () => {
  it('carry the invitation and the name of the strand', () => {
    const link = buildInviteLink(invitation, 'Ann & Bob ~ 100% #1 🎲');
    expect(new URL(link).pathname).toBe('/score/invite');
    expect(parseInviteLink(link)).toEqual({ invitation, strandName: 'Ann & Bob ~ 100% #1 🎲' });
  });
  it('are read as the web page passes them to the app', () => {
    const fragment = new URL(buildInviteLink(invitation, 'Friday rummy')).hash.slice(1);
    expect(parseInviteLink(`sereus-score://invite/${encodeURIComponent(fragment)}`)).toEqual({ invitation, strandName: 'Friday rummy' });
    expect(parseInviteLink(`https://sereus.org/score/invite/#${fragment}`)?.invitation).toBe(invitation);
  });
  it('may be a bare invitation', () => expect(parseInviteLink(` ${invitation}\n`)).toEqual({ invitation }));
  it('may carry a key that makes the newcomer a manager', () => {
    const managerKey = 'k'.repeat(43);
    expect(parseInviteLink(buildInviteLink(invitation, 'Table', managerKey))).toEqual({ invitation, strandName: 'Table', managerKey });
    expect(parseInviteLink(buildInviteLink(invitation, undefined, managerKey))).toEqual({ invitation, managerKey });
  });
  it('survive a damaged name', () => expect(parseInviteLink(`${invitation}~%E0%A4`)).toEqual({ invitation }));
  it.each(['', 'hello', 'https://example.com/#' + invitation, 'https://sereus.org/score/invite', 'sereus-score://invite/%'])(
    'are not made of %j', text => expect(parseInviteLink(text)).toBeNull());
});
