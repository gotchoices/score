import { strings } from '@score/resources';
import React from 'react';
import { useModel } from './model';
import { Banner } from './ui';

/** Says when Sereus is starting, disconnected or stopped, what is unsent on a strand, and that a manager has removed this member. Nothing when all is well. */
export function StatusBanner({ strandId }: { strandId?: string }) {
  const model = useModel();
  const status = model.status();
  const unsent = strandId ? model.unsent(strandId) : null;
  if (strandId && (model.strand(strandId)?.removed || model.strands().find(s => s.id === strandId)?.removed)) return <Banner tone="warning" text={strings.status.removed} />;
  return (
    <>
      {status.node === 'failed' ? (
        <Banner tone="warning" text={strings.status.failed(status.error ?? '')} action={strings.common.tryAgain}
          onAction={() => { model.start().catch(() => undefined); }} />
      ) : status.node === 'starting' ? <Banner text={strings.status.starting} />
        : !status.connected ? <Banner text={strings.status.offline} /> : null}
      {strandId && unsent?.refused ? (
        <Banner tone="warning" text={strings.status.refused(unsent.refused)} action={strings.common.close} onAction={() => model.clearRefused(strandId)} />
      ) : null}
      {/* A moment's delay is normal while connected, and the scores themselves are marked. */}
      {unsent?.count && !status.connected ? <Banner text={strings.status.unsent(unsent.count)} /> : null}
      {unsent?.held && status.connected ? <Banner text={strings.status.held} /> : null}
    </>
  );
}
