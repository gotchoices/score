import { strings } from '@score/resources';
import React, { useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Field, Page, Txt } from '../ui';

export function Welcome({ navigation }: ScreenProps<'Welcome'>) {
  const model = useModel();
  const [name, setName] = useState('');
  const go = async () => {
    if (!name.trim()) return;
    await model.setProfileName(name);
    navigation.replace('Strands');
  };
  return (
    <Page footer={<Button label={strings.common.continue} disabled={!name.trim()} onPress={() => { void go(); }} testID="welcome-continue" />}>
      <Image source={require('../assets/logo.png')} style={styles.logo} accessible={false} />
      <Txt tone="title" center>{strings.welcome.title}</Txt>
      <Txt muted center>{strings.welcome.body}</Txt>
      <Field label={strings.welcome.nameLabel} note={strings.welcome.note} value={name} onChangeText={setName} maxLength={40}
        autoCapitalize="words" autoComplete="given-name" returnKeyType="done" onSubmitEditing={() => { void go(); }} testID="welcome-name" />
    </Page>
  );
}

const styles = StyleSheet.create({ logo: { width: 96, height: 96, alignSelf: 'center', marginTop: 24, resizeMode: 'contain' } });
