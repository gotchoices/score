import type { Result } from '../backend/result.js';
import type { InviteLink } from '../protocol/invite-link.js';
import type { ScoreStrand } from '../backend/score-strand.js';

/** What the app keeps about a strand on this device, so that a list can be shown before it opens. */
export interface StrandSummary {
  id: string;
  name: string;
  /** An unfinished activity, the newest if there are several. */
  activeGame?: string | undefined;
  /** When something last changed here. ISO time. */
  lastActive: string;
  /** `opening`: Sereus is starting it. `failed`: it could not be started, and will be retried. */
  state: 'opening' | 'open' | 'failed';
  /** A manager has taken this member off it. Sereus stops offering it, so it won't open after a restart. */
  removed?: boolean | undefined;
}

export interface ModelStatus {
  node: 'starting' | 'running' | 'failed';
  /** Why the node failed. */
  error?: string;
  /** Others can reach this device, so people can join and scores can be sent. */
  connected: boolean;
}

/** A member invitation is for any number of people, and a manager invitation for one. */
export type InvitationKind = 'member' | 'manager';

export interface Invitation {
  kind: InvitationKind;
  link: string;
  /** ISO time. */
  expiresAt: string;
}

export type JoinStage = 'connecting' | 'opening';

export type JoinErrorKind = 'not-an-invitation' | 'spent' | 'unreachable' | 'busy' | 'refused' | 'failed';
export type JoinResult = 
  /** `manager`: what came of a manager invitation. Until a manager's app confirms it, the newcomer waits. */
  | { ok: true; strandId: string; manager?: 'waiting' | 'used' }
  | { ok: false; kind: JoinErrorKind; message: string };

export type LeaveResult =
  | { ok: true }
  /** `unsent`: scores still waiting to go. `only-manager`: somebody else must be made one first. */
  | { ok: false; kind: 'unsent' | 'only-manager' | 'failed'; message: string };

/** Changes this device has saved and not yet delivered. */
export interface Unsent {
  count: number;
  /** The scores among them, as `scoreKey` names them, and the topics whose answers are among them. */
  items: ReadonlySet<string>;
  /** Changes the strand would not accept, which have been undone here. */
  refused: number;
  /** Changes have waited a while although this device is connected: too few of the others can be reached. */
  held: boolean;
}

/** One of this person's other machines. */
export interface Cadron {
  id: string;
  /** Its address on the network, or null if it has published none. */
  host: string | null;
  alwaysOn: boolean;
  /** This device is connected to it now. */
  connected: boolean;
}
/** What a cadron's code says, to be approved before the machine is added. */
export interface CadronPreview {
  id: string;
  host: string | null;
  /** It can be reached from anywhere, rather than only from its own network. */
  anywhere: boolean;
  /** It has an address that a page served over https may use. */
  secure: boolean;
}
export type CadronErrorKind = 'not-a-code' | 'already-added' | 'unreachable' | 'refused' | 'failed';
export type CadronResult<T = void> = { ok: true; value: T } | { ok: false; kind: CadronErrorKind; message: string };

export const scoreKey = (activityId: string, playerId: string, round: number): string =>
  `${activityId}/${playerId}/${round}`;

/**
 * Everything the screens need. `createLiveModel` runs on Sereus and `createSampleModel` on sample
 * games; screens can't tell which they have.
 */
export interface ScoreModel {
  /** Reads what this device remembers: the profile and the list of strands. Call it before drawing anything. */
  load(): Promise<void>;
  /** Starts Sereus and opens every strand. Safe to call again after a failure. */
  start(): Promise<void>;
  /** Called when the status, the list of strands or what is unsent changes. */
  subscribe(listener: () => void): () => void;
  status(): ModelStatus;

  /** The name used for new strands, or null before one is given. */
  profileName(): string | null;
  setProfileName(name: string): Promise<void>;

  /** Most recently active first. The array changes only when its contents do. */
  strands(): readonly StrandSummary[];
  /** Starts a strand and registers this person as its first player and manager. */
  createStrand(name: string): Promise<Result<string>>;
  /** Redeems an invitation. The caller then sets the player's name on the strand. */
  join(link: InviteLink, onStage: (stage: JoinStage) => void): Promise<JoinResult>;

  /** The strand's data once it is open, or null. A new object replaces it if Sereus rebuilds the strand. */
  strand(strandId: string): ScoreStrand | null;
  /** Calls back when anything on the strand may have changed. */
  watch(strandId: string, onChange: () => void): () => void;
  unsent(strandId: string): Unsent;
  clearRefused(strandId: string): void;

  /** Only the member who started the strand can make invitations. */
  canInvite(strandId: string): boolean;
  invite(strandId: string, kind?: InvitationKind): Promise<Result<Invitation>>;
  /** The member invitation last made for a strand, while it can still be used and names this person's cadrons. */
  invitation(strandId: string): Invitation | null;
  /** One of this person's cadrons can let people in with this invitation, so this device may be closed. */
  answeredElsewhere(invitation: Invitation): Promise<boolean>;
  makeManager(strandId: string, memberKey: string): Promise<Result>;
  removeMember(strandId: string, memberKey: string): Promise<Result>;
  /** Takes this person off the strand and forgets it here. */
  leave(strandId: string): Promise<LeaveResult>;
  /** Forgets the strand here only. Unsent changes are lost, and the others still see a member. */
  forget(strandId: string): Promise<Result>;

  /** Ids of the players hidden on this device in one activity. */
  hidden(activityId: string): readonly string[];
  setHidden(activityId: string, playerIds: readonly string[]): Promise<void>;

  /** This person's other machines. */
  cadrons(): Promise<CadronResult<readonly Cadron[]>>;
  /** Reads a cadron's code without using it. */
  inspectCadron(code: string): Promise<CadronResult<CadronPreview>>;
  /** Adds the machine a code names. Ask the person first, since anyone can send a code. May take two minutes. */
  addCadron(code: string): Promise<CadronResult>;
  removeCadron(id: string): Promise<CadronResult>;

  relay(): string;
  defaultRelay: string;
  /** Tries the relay and then uses it. Fails, changing nothing, if it can't be reached. */
  setRelay(address: string): Promise<Result>;
}
