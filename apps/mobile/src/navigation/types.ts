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
  NewGame: { strandId: string };
  Sheet: { strandId: string; activityId: string };
  Players: { strandId: string; activityId: string };
  Settings: undefined;
};
export type ScreenProps<R extends keyof Routes> = NativeStackScreenProps<Routes, R>;
