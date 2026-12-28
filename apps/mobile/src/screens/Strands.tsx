import type { StrandSummary } from '@score/core';
import { strings } from '@score/resources';
import React, { useLayoutEffect } from 'react';
import { Pressable } from 'react-native';
import { useModel } from '../model';
import type { ScreenProps } from '../navigation/types';
import { StatusBanner } from '../StatusBanner';
import { Button, Page, Row, Txt, useColors } from '../ui';

const detail = (strand: StrandSummary): string => {
  if (strand.removed) return strings.strands.removed;
  if (strand.state === 'failed') return strings.strands.failed;
  const game = strand.activeGame ? strings.strands.playing(strand.activeGame) : strings.strands.noGame;
  return strand.state === 'opening' ? `${strings.strands.opening} ${strand.activeGame ? game : ''}`.trim() : game;
};

export function Strands({ navigation }: ScreenProps<'Strands'>) {
  const model = useModel();
  const c = useColors();
  const strands = model.strands();
  useLayoutEffect(() => navigation.setOptions({
    headerRight: () => (
      <Pressable accessibilityRole="button" hitSlop={12} onPress={() => navigation.navigate('Settings')} testID="open-settings">
        <Txt color={c.accent}>{strings.strands.settings}</Txt>
      </Pressable>
    ),
  }), [navigation, c]);
  return (
    <>
      <StatusBanner />
      <Page footer={(
        <>
          <Button label={strings.strands.start} onPress={() => navigation.navigate('NewStrand')} testID="start-strand" />
          <Button label={strings.strands.join} kind="secondary" onPress={() => navigation.navigate('Join')} testID="join-strand" />
        </>
      )}>
        {strands.length === 0 ? (
          <>
            <Txt tone="heading" center>{strings.strands.emptyTitle}</Txt>
            <Txt muted center>{strings.strands.emptyBody}</Txt>
          </>
        ) : strands.map(strand => (
          <Row key={strand.id} title={strand.name || strings.strands.unnamed} detail={detail(strand)}
            onPress={() => navigation.navigate('Strand', { strandId: strand.id })} testID="strand-row" />
        ))}
      </Page>
    </>
  );
}
