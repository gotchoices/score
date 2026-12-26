import { type InviteLink, type JoinErrorKind, type JoinStage, parseInviteLink } from '@score/core';
import { strings } from '@score/resources';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { report, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Banner, Button, Busy, Field, Page, Txt } from '../ui';

const SLOW_MS = 30_000;

/** Without a link, asks for one. With one, starts joining at once while the person checks their name. */
export function Join({ navigation, route }: ScreenProps<'Join'>) {
  const link = route.params?.link;
  const [text, setText] = useState('');
  const parsed = link ? parseInviteLink(link) : null;
  if (link && parsed) return <Joining key={link} navigation={navigation} link={parsed} />;
  return (
    <Page>
      {link ? <Banner tone="warning" text={strings.join.errors['not-an-invitation']} /> : null}
      <Button label={strings.join.scan} onPress={() => navigation.navigate('Scan')} testID="scan" />
      <Field label={strings.join.paste} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="paste-link"
        {...(text.trim() && !parseInviteLink(text) ? { note: strings.join.notInvitation } : {})} />
      <Button label={strings.join.open} kind="secondary" disabled={!parseInviteLink(text)}
        onPress={() => navigation.setParams({ link: text })} testID="use-link" />
    </Page>
  );
}

function Joining({ navigation, link }: { navigation: ScreenProps<'Join'>['navigation']; link: InviteLink }) {
  const { strandName } = link;
  const model = useModel();
  const [name, setName] = useState(model.profileName() ?? '');
  const [stage, setStage] = useState<JoinStage>('connecting');
  const [strandId, setStrandId] = useState<string>();
  const [failure, setFailure] = useState<JoinErrorKind>();
  const [slow, setSlow] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const mounted = useRef(true);
  const running = useRef(false);

  const enter = useCallback((id: string) => {
    navigation.reset({ index: 1, routes: [{ name: 'Strands' }, { name: 'Strand', params: { strandId: id } }] });
  }, [navigation]);

  const start = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setFailure(undefined);
    setSlow(false);
    const timer = setTimeout(() => { if (mounted.current) setSlow(true); }, SLOW_MS);
    let isNew = false;
    const result = await model.join(link, next => { isNew = true; if (mounted.current) setStage(next); })
      .catch((error: unknown) => ({ ok: false as const, kind: 'failed' as const, message: String(error) }));
    clearTimeout(timer);
    running.current = false;
    if (!mounted.current) return;
    if (!result.ok) {
      console.warn(`[score] join failed: ${result.kind}: ${result.message}`);
      setFailure(result.kind);
    } else {
      if (result.manager === 'used') Alert.alert(strings.join.managerUsed);
      if (isNew) setStrandId(result.strandId);
      else enter(result.strandId);
    }
    // The link is parsed again on each render, but `key` above gives each link its own component.
  }, [model, enter]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    mounted.current = true;
    void start();
    return () => { mounted.current = false; };
  }, [start]);

  // The name is given once the person has confirmed it and the strand is open, whichever is last.
  useEffect(() => {
    if (!confirmed || !strandId) return;
    void (async () => {
      if (!model.profileName()) await model.setProfileName(name);
      const named = await model.strand(strandId)?.setPlayerName(name);
      if (!named || report(named)) enter(strandId);
      else setConfirmed(false);
    })();
  }, [confirmed, strandId]); // eslint-disable-line react-hooks/exhaustive-deps

  const progress = strandId ? strings.join.ready : stage === 'opening' ? strings.join.opening : strings.join.connecting;
  return (
    <Page footer={failure
      ? <Button label={strings.common.tryAgain} onPress={() => { void start(); }} testID="join-again" />
      : <Button label={strings.join.enter} busy={confirmed} disabled={!name.trim()} onPress={() => setConfirmed(true)} testID="join-confirm" />}
    >
      <Txt tone="title">{strandName ? strings.join.joining(strandName) : strings.join.joiningUnnamed}</Txt>
      {failure ? <Banner tone="warning" text={strings.join.errors[failure]} />
        : strandId ? <Txt muted accessibilityLiveRegion="polite">{progress}</Txt> : <Busy text={progress} />}
      {slow && !strandId && !failure ? <Txt muted accessibilityLiveRegion="polite">{strings.join.slow}</Txt> : null}
      <Field label={strings.join.nameLabel} note={strings.join.nameNote} value={name} onChangeText={setName} maxLength={40}
        autoCapitalize="words" returnKeyType="done" onSubmitEditing={() => { if (name.trim() && !failure) setConfirmed(true); }} editable={!confirmed} testID="join-name" />
    </Page>
  );
}
