/** Someone who can have a score. A member's own player has `id === keeperKey`; any other is a stand-in. */
export interface Player {
  id: string;
  keeperKey: string;
  name: string;
}

/** A player's row in one activity. Without one, a member takes part and a stand-in does not. */
export interface Participation {
  playerId: string;
  suspended: boolean;
}

/** One version of a score. The highest revision for a player and round is current. */
export interface ScoreEntry {
  playerId: string;
  round: number;
  revision: number;
  /** Null when the keeper cleared the score. */
  points: number | null;
  /** Claimed by the writer's device. */
  at: string;
}

/** A member vouching for one version of a score, or taking that back. The highest step is current. */
export interface Verification {
  playerId: string;
  round: number;
  /** The score revision it applies to. */
  revision: number;
  verifierKey: string;
  step: number;
  confirmed: boolean;
  at: string;
}

/** A photo supporting one version of a score. */
export interface Proof {
  id: string;
  playerId: string;
  round: number;
  /** The score revision it applies to. */
  revision: number;
  /** Names the photo's bytes, which are kept beside the database. */
  photo: string;
  at: string;
}

export interface ActivityEvent {
  id: string;
  seq: number;
  kind: 'finish' | 'reopen';
  memberKey: string;
  at: string;
}

export interface RegularSettings {
  win: 'high' | 'low' | 'none';
  /** Reaching it causes a notice and nothing else. */
  target?: number;
}

/** Everything about one regular activity, as read from the strand. */
export interface RegularActivity {
  settings: RegularSettings;
  /** Keys of the strand's current members. */
  memberKeys: readonly string[];
  /** Every player on the strand, in display order. */
  players: readonly Player[];
  participation: readonly Participation[];
  entries: readonly ScoreEntry[];
  verifications: readonly Verification[];
  proofs: readonly Proof[];
  events: readonly ActivityEvent[];
}
