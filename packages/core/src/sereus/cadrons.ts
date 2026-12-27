import { type CadreError, dialsOverTls, suggestedName } from '@serfab/cadre-client';
import type { CadreClient } from '@serfab/cadre-client/sereus';
import type { CadronErrorKind, CadronResult, ScoreModel } from '../app/score-model.js';

const kindOf = ({ kind, reason }: CadreError): CadronErrorKind => {
  if (kind === 'invalid-node-code') return reason === 'already-a-cadron' || reason === 'this-device' ? 'already-added' : 'not-a-code';
  if (kind === 'node-unreachable') return 'unreachable';
  return kind === 'claim-refused' ? 'refused' : 'failed';
};
const failed = (error: CadreError): CadronResult<never> => ({ ok: false, kind: kindOf(error), message: error.message });
/** A name, or else the number in the first address. */
const hostOf = (addresses: readonly string[]): string | null =>
  suggestedName({ addresses }) ?? addresses.map(a => /^\/(?:ip4|ip6|dns4|dns6|dns)\/([^/]+)/.exec(a)?.[1]).find(h => h) ?? null;

/** The person's own machines. The codes hold a secret, so they are never logged. `onChange`: a cadron was added or removed. */
export function cadronsOf({ cadre }: Pick<CadreClient, 'cadre'>, onChange: () => void): Pick<ScoreModel, 'cadrons' | 'inspectCadron' | 'addCadron' | 'removeCadron'> {
  return {
    async cadrons() {
      const status = await cadre.status();
      if (!status.ok) return failed(status.error);
      return {
        ok: true,
        value: status.value.machines.filter(m => !m.thisDevice)
          .map(m => ({ id: m.peerId, host: hostOf(m.addresses), alwaysOn: m.alwaysOn === true, connected: m.connected })),
      };
    },
    async inspectCadron(code) {
      const found = await cadre.inspectNodeCode(code.trim());
      if (!found.ok) return failed(found.error);
      const { peerId, addresses, reach } = found.value;
      return { ok: true, value: { id: peerId, host: hostOf(addresses), anywhere: reach === 'anywhere', secure: addresses.some(dialsOverTls) } };
    },
    async addCadron(code) {
      const claimed = await cadre.claimNode(code.trim());
      if (!claimed.ok) return failed(claimed.error);
      onChange();
      return { ok: true, value: undefined };
    },
    async removeCadron(id) {
      const removed = await cadre.removeMachine(id);
      if (!removed.ok) return failed(removed.error);
      onChange();
      return { ok: true, value: undefined };
    },
  };
}
