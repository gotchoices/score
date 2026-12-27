import type { ActivityType } from '@score/core';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type Routes = {
  Welcome: undefined;
  Strands: undefined;
  NewStrand: undefined;
  Join: { link?: string } | undefined;
  /** For an invitation, or else for a cadron's code. */
  Scan: { cadron: true } | undefined;
  Strand: { strandId: string };
  Invite: { strandId: string };
  Members: { strandId: string };
  /** With an activity, changes that game instead. */
  NewGame: { strandId: string; activityId?: string; type?: ActivityType };
  Feedback: { strandId: string; activityId: string };
  NewTopic: { strandId: string; activityId: string };
  Photo: { strandId: string; activityId: string; playerId: string; round: number; revision: number };
  Sheet: { strandId: string; activityId: string };
  Players: { strandId: string; activityId: string };
  Settings: undefined;
  Cadrons: { code?: string } | undefined;
};
export type ScreenProps<R extends keyof Routes> = NativeStackScreenProps<Routes, R>;
