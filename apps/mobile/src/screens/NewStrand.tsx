import { strings } from '@score/resources';
import React, { useState } from 'react';
import { report, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Button, Field, Page, Txt } from '../ui';

export function NewStrand({ navigation }: ScreenProps<'NewStrand'>) {
  const model = useModel();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    const created = await model.createStrand(name);
    setBusy(false);
    if (!report(created) || !created.ok) return;
    navigation.reset({ index: 2, routes: [
      { name: 'Strands' }, { name: 'Strand', params: { strandId: created.value } }, { name: 'Invite', params: { strandId: created.value } },
    ] });
  };
  return (
    <Page footer={(
      <Button label={busy ? strings.newStrand.creating : strings.newStrand.create} busy={busy} disabled={!name.trim()} onPress={() => { void create(); }} testID="create-strand" />
    )}>
      <Txt muted>{strings.strands.emptyBody.split('. ')[0]}.</Txt>
      <Field label={strings.newStrand.label} placeholder={strings.newStrand.placeholder} note={strings.newStrand.note} value={name}
        onChangeText={setName} maxLength={60} autoFocus returnKeyType="done" onSubmitEditing={() => { void create(); }} autoCapitalize="words" editable={!busy} testID="strand-name" />
    </Page>
  );
}
