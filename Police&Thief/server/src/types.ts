export type Role = "police" | "thief";
export type Lane = 0 | 1 | 2;
export type MatchMode = "arcade" | "fhevm" | "practice";

export interface HiddenTurnSubmission {
  moveLane: Lane;
  aimLane: Lane;
}

export interface PlayerState {
  id: string;
  socketId: string | null;
  name: string;
  role: Role | null;
  walletAddress: string | null;
  ready: boolean;
  connected: boolean;
  hp: number;
  ammo: number;
  submittedRound: number;
  pendingTurn: HiddenTurnSubmission | null;
}

export interface RoundResolution {
  round: number;
  policeAim: Lane;
  thiefAim: Lane;
  policeHit: boolean;
  thiefHit: boolean;
  policeBlockedByCover: boolean;
  thiefBlockedByCover: boolean;
  policeShielded: boolean;
  thiefShielded: boolean;
  policeHp: number;
  thiefHp: number;
  winner: Role | "draw" | null;
  txHash?: string;
  fheVerified?: boolean;
  revealedCoverNote: string;
}

export interface MatchStats {
  roundsPlayed: number;
  policeShotsHit: number;
  thiefShotsHit: number;
  policeDodges: number;
  thiefDodges: number;
  shieldBlocks: number;
  fheRoundsVerified: number;
}

export interface RoomInternal {
  code: string;
  mode: MatchMode;
  status: "waiting" | "character-select" | "active" | "resolving" | "finished";
  round: number;
  roundDeadline: number | null;
  onchainMatchId: string | null;
  players: PlayerState[];
  lastResolution: RoundResolution | null;
  winner: Role | "draw" | null;
  stats: MatchStats;
}

export interface PublicPlayerInfo {
  id: string;
  name: string;
  role: Role | null;
  walletAddress: string | null;
  ready: boolean;
  connected: boolean;
  hp: number;
  ammo: number;
  submittedRound: number;
}

export interface RoomSnapshot {
  code: string;
  mode: MatchMode;
  status: "waiting" | "character-select" | "active" | "resolving" | "finished";
  round: number;
  roundDeadline: number | null;
  onchainMatchId: string | null;
  players: PublicPlayerInfo[];
  lastResolution: RoundResolution | null;
  winner: Role | "draw" | null;
  stats: MatchStats;
}
