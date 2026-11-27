export const ATTRS = ['finishing','passing','dribbling','pace','heading','tackling','marking','strength','positioning','reflexes','handling','aerial'] as const;
export type Attr = typeof ATTRS[number];
export type Attributes = Record<Attr, number>;
export type Position = 'GK'|'LB'|'CB'|'RB'|'LM'|'CM'|'CDM'|'RM'|'LW'|'ST'|'RW';
export type Group = 'GK'|'DEF'|'MID'|'FWD';
export type Formation = '4-4-2'|'4-3-3'|'5-4-1';
export type Attack = 'possession'|'wings'|'direct';
export type Defense = 'press'|'deep'|'wide';
export type Mentality = 'cautious'|'balanced'|'aggressive';
export interface Tactics { attack: Attack; defense: Defense; mentality: Mentality }
export interface PlayerTemplate { templateId: string; name: string; group: Group; positions: Position[]; baseAttrs: Attributes; caps: Attributes; unlockLevel: number; buyPrice: number; style: string; provenance?: {country:string;sourceClub:string;sourceGroup:Group;sourceUrl:string;observedAt:string} }
export interface Player { playerId: string; templateId: string; attrs: Attributes; stamina: number; trainingPoints: number }
export interface Team { clubId: string; name: string; roster: Player[]; formation: Formation; lineup: string[]; bench: string[]; tactics: Tactics; mastery: Record<Attack|Defense, number> }
export interface Stats { chances: number; buildup: number; shots: number; onTarget: number; saves: number; goals: number }
export type EventType = 'CHANCE_STARTED'|'BUILDUP_LOST'|'SHOT_OFF_TARGET'|'SAVE'|'GOAL'|'HALFTIME'|'SUBSTITUTION'|'FULLTIME';
export interface MatchEvent { eventId: string; matchId: string; sequence: number; tick: number; type: EventType; teamId?: string; actorIds: string[]; shotType?: 'normal'|'header'; scoreAfter?: [number, number] }
export type MatchPhase = 'STARTED'|'HALFTIME'|'COMPLETED'|'SETTLED';
export interface HalfPlan { formation: Formation; lineup: string[]; tactics: Tactics }
export interface MatchSession {
 matchId: string; type: 'campaign'|'league'|'friendly'; nodeId?: number; seed: number;
 versions: { engine: string; balance: string; content: string; prng: string };
 state: MatchPhase; tick: number; rngState: number; momentum: [number,number]; score: [number,number];
 initial: [Team,Team]; teams: [Team,Team]; events: MatchEvent[]; stats: [Stats,Stats];
 tacticTicks: [Record<string,number>,Record<string,number>]; substitutions: [number,number]; removed: [string[],string[]];
 halfPlans?: [HalfPlan,HalfPlan];
}
export interface Fixture { id: string; round: number; home: string; away: string; seed?: number; score?: [number,number] }
export interface Season { seasonId: string; tier: number; round: number; fixtures: Fixture[]; rewardClaimed: boolean }
export interface Standing { clubId: string; played: number; points: number; gf: number; ga: number }
export interface Settlement { matchId: string; commandId: string; walletDelta: number; xpDelta: number; claimedKeys: string[] }
export interface Career {
 careerId: string; team: Team; money: number; managerXP: number; managerLevel: number;
 worldDay: number; rewardedMatchCount: number; trainingCycle: number; trainingLeft: number; trained: string[]; facility: number;
 market: string[]; marketEpoch: number; bought: string[]; nextPlayer: number; matchSerial: number;
 firstWins: number[]; claimed: string[]; tutorial: string[]; tutorialSkipped: boolean;
 tacticProgress: Record<Attack|Defense,number>; npcTeams: Team[]; season: Season; seasonHistory: { seasonId: string; tier: number; rank: number }[]; unlockedTier: number;
 match?: MatchSession; settlements: Settlement[];
}
export interface SaveEnvelope { schemaVersion: number; revision: number; saveId: string; updatedAt: string; payload: Career; checksum: string }
