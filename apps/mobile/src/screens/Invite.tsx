import type { Invitation, InvitationKind } from '@score/core';
import { strings } from '@score/resources';
import React, { useCallback, useEffect, useState } from 'react';
import { Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { confirm, useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Banner, Button, Busy, Choices, dateText, Page, Txt } from '../ui';

const READY_MS = 3000;

export function Invite({ route }: ScreenProps<'Invite'>) {
  const { strandId } = route.params;
  const model = useModel();
  const { connected } = model.status();
  const { width, height } = useWindowDimensions();
  const [kind, setKind] = useState<InvitationKind>('member');
  const [forMembers, setForMembers] = useState(() => model.invitation(strandId) ?? undefined);
  const [forManager, setForManager] = useState<Invitation>();
  const invitation = kind === 'member' ? forMembers : forManager;
  const [state, setState] = useState<'idle' | 'making' | 'failed'>('idle');
  const { data: names } = useStrandData(strandId, async strand => {
    const [members, players] = await Promise.all([strand.memberKeys(), strand.players()]);
    return members.map(key => players.find(p => p.id === key)?.name ?? strings.members.noName)
      .sort((a, b) => a.localeCompare(b));
  });
  const expired = !!invitation && new Date(invitation.expiresAt).getTime() <= Date.now();

  const make = useCallback(async () => {
    setState('making');
    const made = await model.invite(strandId, kind);
    if (made.ok) (kind === 'member' ? setForMembers : setForManager)(made.value);
    else console.warn(`[score] invite: ${made.error.message}`);
    setState(made.ok ? 'idle' : 'failed');
  }, [model, strandId, kind]);
  const makeForManager = async () => {
    if (await confirm(strings.invite.managerMake, strings.invite.managerExplain, strings.common.continue)) await make();
  };
  useEffect(() => {
    if (kind === 'member' && connected && (!invitation || expired) && state === 'idle') void make();
  }, [kind, connected, invitation, expired, state, make]);

  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    if (!invitation) return undefined;
    let current = true;
    const ask = async () => { const answer = await model.answeredElsewhere(invitation); if (current) setReady(answer); };
    ask().catch(() => undefined);
    const timer = setInterval(() => { ask().catch(() => undefined); }, READY_MS);
    return () => { current = false; clearInterval(timer); };
  }, [model, invitation]);

  const size = Math.min(width - 72, height * 0.55, 420);
  return (
    <Page footer={invitation && !expired ? (
      <>
        <Button label={strings.invite.share} onPress={() => { void Share.share({ message: invitation.link }); }} testID="share-link" />
        <Button label={strings.invite.renew} kind="plain" busy={state === 'making'} disabled={!connected} onPress={() => { void (kind === 'member' ? make() : makeForManager()); }} />
      </>
    ) : null}>
      <Choices label={strings.invite.kind} value={kind} onChange={next => { setKind(next); setState('idle'); }}
        options={[{ value: 'member', label: strings.invite.member }, { value: 'manager', label: strings.invite.managerKind }]} />
      {!connected ? <Banner tone="warning" text={strings.invite.offline} /> : null}
      {state === 'failed' ? <Banner tone="warning" text={strings.invite.failed} action={strings.common.tryAgain} onAction={() => { void make(); }} /> : null}
      {invitation && !expired ? (
        <>
          <Txt center>{kind === 'member' ? strings.invite.body : strings.invite.managerBody}</Txt>
          {/* Always dark on white: many scanners can't read an inverted code. */}
          <View style={styles.code} accessible accessibilityRole="image" accessibilityLabel={strings.invite.code}>
            <QRCode value={invitation.link} size={size} ecl="L" backgroundColor="#ffffff" color="#000000" />
          </View>
          <Txt tone="small" muted center>{strings.invite.expires(dateText(invitation.expiresAt))}</Txt>
          <Txt tone="small" muted center>{ready && kind === 'member' ? strings.invite.mayClose : strings.invite.keepOpen}</Txt>
        </>
      ) : state === 'making' ? <Busy text={strings.invite.making} /> : kind === 'manager' ? (
        <>
          <Txt muted>{strings.invite.managerBody}</Txt>
          <Button label={strings.invite.managerMake} kind="secondary" disabled={!connected} onPress={() => { void makeForManager(); }} testID="make-manager-invite" />
        </>
      ) : null}
      <Txt tone="heading">{strings.invite.joined}</Txt>
      <Txt accessibilityLiveRegion="polite">{(names ?? []).join(', ')}</Txt>
      <Txt tone="small" muted>{strings.invite.notCancelled}</Txt>
    </Page>
  );
}

const styles = StyleSheet.create({ code: { alignSelf: 'center', padding: 16, backgroundColor: '#ffffff', borderRadius: 12 } });
