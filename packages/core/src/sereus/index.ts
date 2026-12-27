import {
  addManager, type CadreNode, type CadreNodeConfig, type ConnectionCounts, generateStrandMemberKey, isStrandManager, leaveStrand, removeManager, type SAppConfig,
  strandMemberKeyPair,
} from '@serfab/cadre-core';
import type { Database } from '@quereus/quereus';
import { ScoreStrand } from '../backend/score-strand.js';
import { SCORE_SCHEMA_QSQL } from '../protocol/schema.generated.js';
import { newId } from '../protocol/new-id.js';
import type { Signer } from '../protocol/sign.js';

export const SCORE_SAPP_ID = 'org.sereus.score';

/** Every member must run the same `schemaVersion`; raise it with any change to the schema. */
export function getScoreSAppConfig(): SAppConfig {
  return {
    id: SCORE_SAPP_ID,
    version: '0.1.0',
    schemaVersion: 1,
    schema: SCORE_SCHEMA_QSQL,
    signature: '', // Unsigned, so nodes are built with requireSignedSchemas: false, as Chat's are.
    latencyHint: 'interactive',
  };
}

/**
 * How many others a device will talk to. Sereus allows 16 unless told otherwise, so the 17th person could
 * not join. It also takes few new connections a second from one address, and everyone behind a relay has
 * the relay's.
 */
export const CONNECTIONS = {
  maxConnections: 128, inboundConnectionThreshold: 100, maxIncomingPendingConnections: 100,
} as const satisfies ConnectionCounts;

/** What every app's node needs for Score. */
export const forScore = (config: CadreNodeConfig): CadreNodeConfig => ({
  ...config,
  network: { ...config.network, connectionCounts: CONNECTIONS },
  strandFilter: { mode: 'sAppId', sAppId: SCORE_SAPP_ID },
  // Score's schema isn't signed yet, and Sereus would refuse it.
  requireSignedSchemas: false,
});

/** A running strand's database and this party's own key for it. */
async function attached(node: CadreNode, strandId: string): Promise<{ db: Database; me: Signer }> {
  const db = node.getStrand(strandId)?.database?.getDatabase();
  if (!db) throw new Error(`Strand ${strandId} is not writable on this device yet`);
  const key = await node.getControlDatabase()?.queryStrandPartyKey(strandId);
  if (!key) throw new Error(`This device has no member key for strand ${strandId}`);
  return { db, me: strandMemberKeyPair(key) };
}

export async function openScoreStrand(node: CadreNode, strandId: string): Promise<ScoreStrand> {
  const { db, me } = await attached(node, strandId);
  return new ScoreStrand(db, me);
}

/** Starts a closed strand with this party as its first member and manager. */
export async function foundScoreStrand(node: CadreNode, strandId: string = newId()): Promise<string> {
  await node.foundStrand({
    strandId, type: 'c', memberPrivateKey: await generateStrandMemberKey(), sAppConfig: getScoreSAppConfig(),
  });
  return strandId;
}

/** An invitation as text, for a link or QR code. Only the founding party can make one. */
export async function inviteToStrand(
  node: CadreNode, strandId: string, options: { uses: number; expiresInMs: number },
): Promise<string> {
  const invitation = await node.createOpenInvitation(SCORE_SAPP_ID, options.expiresInMs);
  await node.publishFormationInvite(invitation.token, SCORE_SAPP_ID, {
    strandId, totalUses: options.uses, expiresAtMs: invitation.expiration.getTime(),
  });
  return node.encodeInvitation(invitation);
}

/** Redeems an invitation. Resolves once the strand can be read and written here. */
export async function joinScoreStrand(node: CadreNode, invitation: string): Promise<string> {
  const formed = await node.formStrand(node.decodeInvitation(invitation), { purpose: 'score' });
  await node.addStrand({
    strandRow: {
      Id: formed.strandId, Type: 'c', MemberPrivateKey: formed.memberPrivateKey ?? null,
      FounderOwnerKey: null, FounderPeerId: null,
    },
    sAppConfig: getScoreSAppConfig(),
    founder: false,
  });
  return formed.strandId;
}

/** Makes a member a manager. */
export async function promote(node: CadreNode, strandId: string, memberKey: string): Promise<void> {
  const { db, me } = await attached(node, strandId);
  await addManager(db, { byManagerKeyPair: me, newManagerKey: memberKey });
}

/**
 * Takes this member off the strand, resigning first if they manage it. The app then forgets the
 * strand, once it has seen that another member holds this change.
 */
export async function leaveMembership(node: CadreNode, strandId: string): Promise<void> {
  const { db, me } = await attached(node, strandId);
  if (await isStrandManager(db, me.publicKeyB64)) {
    await removeManager(db, { byManagerKeyPair: me, targetManagerKey: me.publicKeyB64 });
  }
  await leaveStrand(db, { memberKeyPair: me });
}

export { createLiveModel } from './live-model.js';
export type { NodeHost } from './node-host.js';
