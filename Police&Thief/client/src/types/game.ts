export type Role = "police" | "thief";
export type Lane = 0 | 1 | 2;
export type Screen = "landing" | "lobby" | "character-select" | "arena" | "results";
export type MatchMode = "arcade" | "fhevm" | "practice";

export type BarricadeType = "concrete" | "sandbag" | "wood";

export interface PlayerInfo {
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

export interface RoomSnapshot {
  code: string;
  mode: MatchMode;
  status: "waiting" | "character-select" | "active" | "resolving" | "finished";
  round: number;
  roundDeadline: number | null;
  onchainMatchId: string | null;
  players: PlayerInfo[];
  lastResolution: RoundResolution | null;
  winner: Role | "draw" | null;
  stats: MatchStats;
}

export interface WalletState {
  address: string | null;
  chainId: number | null;
  connecting: boolean;
  fheReady: boolean;
  fheStatus: string;
  error: string | null;
}
