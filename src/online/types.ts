import type { Career, HalfPlan, MatchSession } from "../domain/types";
export interface Account {
  id: string;
  email: string;
  displayName: string;
  verified: boolean;
}
export interface OnlineClub {
  career: Career;
  revision: number;
}
export interface HistoryEntry {
  roomId: string;
  opponent: string;
  side: number;
  score: [number, number];
  finishedAt: number;
}
export interface RoomView {
  id: string;
  code: string;
  phase:
    | "WAITING"
    | "LOBBY"
    | "STARTED"
    | "HALFTIME"
    | "COMPLETED"
    | "CANCELLED";
  names: [string, string | null];
  ready: [boolean, boolean];
  submitted: [boolean, boolean];
  side: number;
  revision: number;
  serverNow: number;
  deadline?: number;
  ownPlan?: HalfPlan;
  session?: MatchSession;
}
export interface OnlineState {
  user: Account | null;
  club?: OnlineClub;
  activeRoom?: string;
  history: HistoryEntry[];
  localMail: boolean;
}
/** Wire input contains decisions, never player attributes or currency. */
export type TeamSelection = HalfPlan & { bench: string[] };
