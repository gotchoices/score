import type { Invitation } from '@score/core';
import { strings } from '@score/resources';
import React, { useCallback, useEffect, useState } from 'react';
import { Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useModel, useStrandData } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Banner, Button, Busy, dateText, Page, Txt } from '../ui';

/** The invitation last made for each strand, so that reopening the screen shows the same code. */
const current = new Map<string, Invitation>();

export function Invite({ route }: ScreenProps<'Invite'>) {
  const { strandId } = route.params;
  const model = useModel();
  const { connected } = model.status();
  const { width, height } = useWindowDimensions();
  const [invitation, setInvitation] = useState(current.get(strandId));
  const [state, setState] = useState<'idle' | 'making' | 'failed'>('idle');
  const { data: names } = useStrandData(strandId, async strand => {
    const [members, players] = await Promise.all([strand.memberKeys(), strand.players()]);
    return members.map(key => players.find(p => p.id === key)?.name ?? strings.members.noName)
      .sort((a, b) => a.localeCompare(b));
  });
  const expired = !!invitation && new Date(invitation.expiresAt).getTime() <= Date.now();

  const make = useCallback(async () => {
    setState('making');
    const made = await model.invite(strandId);
    if (made.ok) {
      current.set(strandId, made.value);
      setInvitation(made.value);
    } else console.warn(`[score] invite: ${made.error.message}`);
    setState(made.ok ? 'idle' : 'failed');
  }, [model, strandId]);
  useEffect(() => {
    if (connected && (!invitation || expired) && state === 'idle') void make();
  }, [connected, invitation, expired, state, make]);

  const size = Math.min(width - 72, height * 0.55, 420);
  return (
    <Page footer={invitation && !expired ? (
      <>
        <Button label={strings.invite.share} onPress={() => { void Share.share({ message: invitation.link }); }} testID="share-link" />
        <Button label={strings.invite.renew} kind="plain" busy={state === 'making'} disabled={!connected} onPress={() => { void make(); }} />
      </>
    ) : null}>
      {!connected ? <Banner tone="warning" text={strings.invite.offline} /> : null}
      {state === 'failed' ? <Banner tone="warning" text={strings.invite.failed} action={strings.common.tryAgain} onAction={() => { void make(); }} /> : null}
      {invitation && !expired ? (
        <>
          <Txt center>{strings.invite.body}</Txt>
          {/* Always dark on white: many scanners can't read an inverted code. */}
          <View style={styles.code} accessible accessibilityRole="image" accessibilityLabel={strings.invite.code}>
            <QRCode value={invitation.link} size={size} ecl="L" backgroundColor="#ffffff" color="#000000" />
          </View>
          <Txt tone="small" muted center>{strings.invite.expires(dateText(invitation.expiresAt))}</Txt>
          <Txt tone="small" muted center>{strings.invite.keepOpen}</Txt>
        </>
      ) : state === 'making' ? <Busy text={strings.invite.making} /> : null}
      <Txt tone="heading">{strings.invite.joined}</Txt>
      <Txt accessibilityLiveRegion="polite">{(names ?? []).join(', ')}</Txt>
      <Txt tone="small" muted>{strings.invite.notCancelled}</Txt>
    </Page>
  );
}

const styles = StyleSheet.create({ code: { alignSelf: 'center', padding: 16, backgroundColor: '#ffffff', borderRadius: 12 } });
