import { strings } from '@score/resources';
import React, { useState } from 'react';
import { useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Banner, Button, Field, Page, Txt } from '../ui';

export function Settings({ navigation }: ScreenProps<'Settings'>) {
  const model = useModel();
  const [name, setName] = useState(model.profileName() ?? '');
  const [relay, setRelay] = useState(model.relay());
  const [state, setState] = useState<'idle' | 'checking' | 'failed' | 'saved'>('idle');
  const use = async (address: string) => {
    setState('checking');
    const result = await model.setRelay(address.trim());
    if (!result.ok) console.warn(`[score] relay: ${result.error.message}`);
    setState(result.ok ? 'saved' : 'failed');
    if (result.ok) setRelay(address.trim());
  };
  return (
    <Page>
      <Field label={strings.settings.profile} note={strings.settings.profileNote} value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" testID="profile-name" />
      <Button label={strings.common.save} kind="secondary" disabled={!name.trim() || name.trim() === model.profileName()} onPress={() => { void model.setProfileName(name); }} />
      <Button label={strings.cadrons.title} kind="secondary" onPress={() => navigation.navigate('Cadrons')} testID="open-cadrons" />
      <Txt tone="heading">{strings.settings.relay}</Txt>
      <Txt muted>{strings.settings.relayNote}</Txt>
      <Txt>{model.status().connected ? strings.settings.connected : strings.settings.notConnected}</Txt>
      <Field label={strings.settings.relayAddress} value={relay} onChangeText={text => { setRelay(text); setState('idle'); }} autoCapitalize="none" autoCorrect={false} multiline testID="relay-address" />
      {state === 'failed' ? <Banner tone="warning" text={strings.settings.relayFailed} /> : null}
      {state === 'saved' ? <Banner text={strings.settings.relaySaved} /> : null}
      <Button label={state === 'checking' ? strings.settings.relayChecking : strings.settings.relayCheck} kind="secondary" busy={state === 'checking'}
        disabled={!relay.trim() || relay.trim() === model.relay()} onPress={() => { void use(relay); }} />
      {model.relay() !== model.defaultRelay ? (
        <Button label={strings.settings.relayDefault} kind="plain" disabled={state === 'checking'} onPress={() => { void use(model.defaultRelay); }} />
      ) : null}
      <Txt tone="heading">{strings.settings.privacy}</Txt>
      <Txt muted>{strings.settings.privacyBody}</Txt>
    </Page>
  );
}
