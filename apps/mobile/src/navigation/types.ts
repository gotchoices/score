import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type Routes = {
  Welcome: undefined;
  Strands: undefined;
  NewStrand: undefined;
  Join: { link?: string } | undefined;
  Scan: undefined;
  Strand: { strandId: string };
  Invite: { strandId: string };
  Members: { strandId: string };
  /** With an activity, changes that game instead. */
  NewGame: { strandId: string; activityId?: string };
  Photo: { strandId: string; activityId: string; playerId: string; round: number; revision: number };
  Sheet: { strandId: string; activityId: string };
  Players: { strandId: string; activityId: string };
  Settings: undefined;
};
export type ScreenProps<R extends keyof Routes> = NativeStackScreenProps<Routes, R>;
