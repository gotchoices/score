import type { Cadron } from '@score/core';
import { strings } from '@score/resources';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { confirm, useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { Banner, Busy, Button, Field, Page, Row, Txt } from '../ui';

const words = strings.cadrons;
const REFRESH_MS = 4000;

export function Cadrons({ navigation, route }: ScreenProps<'Cadrons'>) {
  const model = useModel();
  const [list, setList] = useState<readonly Cadron[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ text: string; tone: 'info' | 'warning' } | null>(null);
  const scanned = route.params?.code;
  const handled = useRef<string | undefined>(undefined);

  const read = useCallback(async () => {
    const found = await model.cadrons();
    if (found.ok) setList(found.value);
  }, [model]);
  useEffect(() => {
    read().catch(() => undefined);
    const timer = setInterval(() => { read().catch(() => undefined); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [read]);

  const run = async (work: () => ReturnType<typeof model.addCadron>, done: string | null) => {
    setBusy(true);
    const result = await work();
    if (!result.ok) console.warn(`[score] cadron: ${result.kind}: ${result.message}`);
    setSaid(result.ok ? (done ? { text: done, tone: 'info' } : null) : { text: words.errors[result.kind], tone: 'warning' });
    await read();
    setBusy(false);
    return result.ok;
  };
  const add = async (text: string) => {
    setSaid(null);
    const found = await model.inspectCadron(text);
    if (!found.ok) { setSaid({ text: words.errors[found.kind], tone: 'warning' }); return; }
    const { host, id, anywhere } = found.value;
    const body = words.approveBody(host ?? words.noHost, id.slice(-6)) + (anywhere ? '' : `\n\n${words.homeOnly}`);
    if (!(await confirm(words.approve, body, words.add))) return;
    if (await run(() => model.addCadron(text), words.added)) setCode('');
  };
  const remove = async (id: string) => {
    if (await confirm(words.remove, words.removeBody, words.remove, true)) await run(() => model.removeCadron(id), null);
  };
  useEffect(() => {
    if (!scanned || handled.current === scanned) return;
    handled.current = scanned;
    add(scanned).catch(() => undefined);
  });

  return (
    <Page>
      <Txt muted>{words.about}</Txt>
      <Row title={words.thisDevice} />
      {list.map(c => (
        <Row key={c.id} title={c.host ?? words.noHost} testID="cadron"
          detail={[c.connected ? words.connected : words.notConnected, ...(c.alwaysOn ? [words.alwaysOn] : [])].join(' · ')}>
          <Button label={words.remove} kind="danger" disabled={busy} onPress={() => { void remove(c.id); }} testID="remove-cadron" />
        </Row>
      ))}
      {said ? <Banner text={said.text} tone={said.tone} /> : null}
      {busy ? <Busy text={words.adding} /> : (
        <>
          <Txt muted>{words.how}</Txt>
          <Button label={words.scan} onPress={() => navigation.navigate('Scan', { cadron: true })} />
          <Field label={words.paste} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} multiline testID="cadron-code" />
          <Button label={words.check} kind="secondary" disabled={!code.trim()} onPress={() => { void add(code); }} testID="check-cadron" />
        </>
      )}
    </Page>
  );
}
