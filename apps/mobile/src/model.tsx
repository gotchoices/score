import { createReader, type ErrorKind, type Game, type Result, type ScoreModel, type ScoreStrand } from '@score/core';
import { strings } from '@score/resources';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

const ModelContext = createContext<ScoreModel | null>(null);

export function ModelProvider({ model, children }: { model: ScoreModel; children: React.ReactNode }) {
  return <ModelContext.Provider value={model}>{children}</ModelContext.Provider>;
}

/** The app's model. The screen draws again whenever the strands, the connection or unsent changes do. */
export function useModel(): ScoreModel {
  const model = useContext(ModelContext);
  if (!model) throw new Error('No ModelProvider');
  const [, setVersion] = useState(0);
  useEffect(() => model.subscribe(() => setVersion(v => v + 1)), [model]);
  return model;
}

/** Reads something from a strand, and again whenever the strand changes. Undefined until it is first read. */
export function useStrandData<T>(strandId: string, read: (strand: ScoreStrand) => Promise<T>): { data: T | undefined; reload: () => Promise<void> } {
  const model = useContext(ModelContext)!;
  const [data, setData] = useState<T>();
  const latest = useRef(read);
  latest.current = read;
  const mounted = useRef(true);

  /** Resolves once everything saved before the call has been read. */
  const reload = useMemo(() => createReader(async () => {
    try {
      const strand = model.strand(strandId);
      if (!strand) return;
      const next = await latest.current(strand);
      if (mounted.current) setData(next);
    } catch (error) {
      // The next change, or the regular re-read, tries again.
      console.warn('[score] could not read the strand:', error);
    }
  }), [model, strandId]);

  useEffect(() => {
    mounted.current = true;
    const stop = model.watch(strandId, () => { void reload(); });
    return () => { mounted.current = false; stop(); };
  }, [model, strandId, reload]);

  return { data, reload };
}

/** A game with this device's hidden players left out. Null if it has been deleted. */
export function useGame(strandId: string, activityId: string): { game: Game | null | undefined; reload: () => Promise<void> } {
  const model = useModel();
  const { data, reload } = useStrandData(strandId, strand => strand.game(activityId, model.hidden(activityId)));
  return { game: data, reload };
}

export const errorText = (kind: ErrorKind): string => strings.errors[kind];

/** Tells the person why something was refused. Returns whether it worked. */
export function report(result: Result<unknown>): boolean {
  if (result.ok) return true;
  console.warn(`[score] ${result.error.kind}: ${result.error.message}`);
  Alert.alert(errorText(result.error.kind));
  return false;
}

/** Asks before doing something. Resolves to whether the person agreed. */
export function confirm(title: string, body: string, action: string, destructive = false): Promise<boolean> {
  return new Promise(resolve => {
    Alert.alert(title, body, [
      { text: strings.common.cancel, style: 'cancel', onPress: () => resolve(false) },
      { text: action, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
