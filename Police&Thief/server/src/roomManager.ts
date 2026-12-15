import { randomInt } from "node:crypto";
import {
  Lane,
  MatchMode,
  PlayerState,
  RoomInternal,
  RoomSnapshot,
  RoundResolution,
  Role,
} from "./types.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const INITIAL_HP = 3;
const INITIAL_AMMO = 99;
const BOT_ID = "BOT_RIVAL";

export class RoomManager {
  private rooms = new Map<string, RoomInternal>();
  private socketToRoom = new Map<string, { code: string; playerId: string }>();

  private generateCode(): string {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = "";
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error("Could not allocate unique room code");
  }

  public toSnapshot(room: RoomInternal): RoomSnapshot {
    return {
      code: room.code,
      mode: room.mode,
      status: room.status,
      round: room.round,
      roundDeadline: room.roundDeadline,
      onchainMatchId: room.onchainMatchId,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        walletAddress: p.walletAddress,
        ready: p.ready,
        connected: p.connected,
        hp: p.hp,
        ammo: p.ammo,
        submittedRound: p.submittedRound,
      })),
      lastResolution: room.lastResolution,
      winner: room.winner,
      stats: { ...room.stats },
    };
  }

  public getRoom(code: string): RoomInternal | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public getSocketBinding(socketId: string): { code: string; playerId: string } | undefined {
    return this.socketToRoom.get(socketId);
  }

  public createRoom(params: {
    playerId: string;
    socketId: string;
    playerName: string;
    walletAddress: string | null;
    mode: MatchMode;
  }): RoomSnapshot {
    const code = this.generateCode();
    const host: PlayerState = {
      id: params.playerId,
      socketId: params.socketId,
      name: params.playerName.trim().slice(0, 18) || "Player 1",
      role: "police",
      walletAddress: params.walletAddress,
      ready: false,
      connected: true,
      hp: INITIAL_HP,
      ammo: INITIAL_AMMO,
      submittedRound: 0,
      pendingTurn: null,
    };

    const players: PlayerState[] = [host];
    if (params.mode === "practice") {
      players.push({
        id: BOT_ID,
        socketId: null,
        name: "Street Bot",
        role: "thief",
        walletAddress: null,
        ready: true,
        connected: true,
        hp: INITIAL_HP,
        ammo: INITIAL_AMMO,
        submittedRound: 0,
        pendingTurn: null,
      });
    }

    const room: RoomInternal = {
      code,
      mode: params.mode,
      status: "character-select",
      round: 1,
      roundDeadline: null,
      onchainMatchId: null,
      players,
      lastResolution: null,
      winner: null,
      stats: {
        roundsPlayed: 0,
        policeShotsHit: 0,
        thiefShotsHit: 0,
        policeDodges: 0,
        thiefDodges: 0,
        shieldBlocks: 0,
        fheRoundsVerified: 0,
      },
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(params.socketId, { code, playerId: params.playerId });
    return this.toSnapshot(room);
  }

  public joinRoom(params: {
    code: string;
    playerId: string;
    socketId: string;
    playerName: string;
    walletAddress: string | null;
  }): RoomSnapshot {
    const room = this.rooms.get(params.code.toUpperCase());
    if (!room) {
      throw new Error("Room not found. Check your 6-character code.");
    }

    // Reconnection check
    const existing = room.players.find((p) => p.id === params.playerId);
    if (existing) {
      existing.socketId = params.socketId;
      existing.connected = true;
      if (params.walletAddress) existing.walletAddress = params.walletAddress;
      this.socketToRoom.set(params.socketId, { code: room.code, playerId: existing.id });
      return this.toSnapshot(room);
    }

    if (room.players.length >= 2) {
      throw new Error("Room is already full.");
    }

    const hostRole = room.players[0]?.role;
    const assignedRole: Role = hostRole === "police" ? "thief" : "police";

    const guest: PlayerState = {
      id: params.playerId,
      socketId: params.socketId,
      name: params.playerName.trim().slice(0, 18) || "Player 2",
      role: assignedRole,
      walletAddress: params.walletAddress,
      ready: false,
      connected: true,
      hp: INITIAL_HP,
      ammo: INITIAL_AMMO,
      submittedRound: 0,
      pendingTurn: null,
    };

    room.players.push(guest);
    this.socketToRoom.set(params.socketId, { code: room.code, playerId: guest.id });
    return this.toSnapshot(room);
  }

  public selectRole(code: string, playerId: string, role: Role): RoomSnapshot {
    const room = this.requireRoom(code);
    if (room.status !== "character-select" && room.status !== "waiting") {
      throw new Error("Cannot switch roles after match start.");
    }
    const player = this.requirePlayer(room, playerId);
    const takenByOther = room.players.find((p) => p.id !== playerId && p.role === role);
    if (takenByOther && room.mode !== "practice") {
      throw new Error(`${role.toUpperCase()} is already taken by ${takenByOther.name}.`);
    }
    player.role = role;
    player.ready = false;
    if (room.mode === "practice") {
      const bot = room.players.find((p) => p.id === BOT_ID);
      if (bot) bot.role = role === "police" ? "thief" : "police";
    }
    return this.toSnapshot(room);
  }

  public toggleReady(code: string, playerId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    const player = this.requirePlayer(room, playerId);
    if (!player.role) {
      throw new Error("Select Police or Thief first.");
    }
    player.ready = !player.ready;

    const bothPresent = room.players.length === 2;
    const allReady = room.players.every((p) => p.ready && p.role !== null);
    if (bothPresent && allReady) {
      room.status = "active";
      room.round = 1;
      room.lastResolution = null;
      room.winner = null;
    }
    return this.toSnapshot(room);
  }

  public setOnchainMatchId(code: string, playerId: string, matchId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);
    room.onchainMatchId = matchId;
    return this.toSnapshot(room);
  }

  public submitTurn(params: {
    code: string;
    playerId: string;
    moveLane: number;
    aimLane: number;
  }): { snapshot: RoomSnapshot; resolved: RoundResolution | null } {
    const room = this.requireRoom(params.code);
    if (room.status !== "active") {
      throw new Error("Match is not active.");
    }
    const player = this.requirePlayer(room, params.playerId);
    if (player.submittedRound >= room.round) {
      throw new Error("You already submitted your move for this round.");
    }

    const moveLane = this.validateLane(params.moveLane);
    const aimLane = this.validateLane(params.aimLane);

    player.submittedRound = room.round;
    player.pendingTurn = { moveLane, aimLane };
    player.ammo = Math.max(0, player.ammo - 1);

    // Practice bot generates an unpredictable server-side move & aim
    if (room.mode === "practice") {
      const bot = room.players.find((p) => p.id === BOT_ID);
      if (bot && bot.submittedRound < room.round) {
        bot.submittedRound = room.round;
        bot.pendingTurn = {
          moveLane: randomInt(0, 3) as Lane,
          aimLane: randomInt(0, 3) as Lane,
        };
      }
    }

    const bothSubmitted =
      room.players.length === 2 && room.players.every((p) => p.submittedRound >= room.round);

    if (!bothSubmitted) {
      return { snapshot: this.toSnapshot(room), resolved: null };
    }

    const resolved = this.resolveCurrentRound(room);
    return { snapshot: this.toSnapshot(room), resolved };
  }

  /**
   * Apply a KMS-verified FHEVM round resolution emitted from Sepolia.
   */
  public applyOnchainResolution(params: {
    code: string;
    playerId: string;
    round: number;
    policeAim: Lane;
    thiefAim: Lane;
    policeHit: boolean;
    thiefHit: boolean;
    policeShielded: boolean;
    thiefShielded: boolean;
    policeHp: number;
    thiefHp: number;
    txHash: string;
  }): RoomSnapshot {
    const room = this.requireRoom(params.code);
    this.requirePlayer(room, params.playerId);

    if (room.lastResolution && room.lastResolution.round === params.round) {
      return this.toSnapshot(room);
    }

    const police = room.players.find((p) => p.role === "police");
    const thief = room.players.find((p) => p.role === "thief");
    if (!police || !thief) throw new Error("Missing roles");

    police.hp = params.policeHp;
    thief.hp = params.thiefHp;
    police.pendingTurn = null;
    thief.pendingTurn = null;

    let winner: Role | "draw" | null = null;
    if (police.hp <= 0 && thief.hp <= 0) winner = "draw";
    else if (thief.hp <= 0) winner = "police";
    else if (police.hp <= 0) winner = "thief";

    room.stats.roundsPlayed += 1;
    room.stats.fheRoundsVerified += 1;
    if (params.policeHit) room.stats.policeShotsHit += 1;
    else room.stats.thiefDodges += 1;
    if (params.thiefHit) room.stats.thiefShotsHit += 1;
    else room.stats.policeDodges += 1;
    if (params.policeShielded || params.thiefShielded) room.stats.shieldBlocks += 1;

    const resolution: RoundResolution = {
      round: params.round,
      policeAim: params.policeAim,
      thiefAim: params.thiefAim,
      policeHit: params.policeHit,
      thiefHit: params.thiefHit,
      policeBlockedByCover: !params.thiefHit,
      thiefBlockedByCover: !params.policeHit,
      policeShielded: params.policeShielded,
      thiefShielded: params.thiefShielded,
      policeHp: police.hp,
      thiefHp: thief.hp,
      winner,
      txHash: params.txHash,
      fheVerified: true,
      revealedCoverNote:
        !params.policeHit && !params.thiefHit
          ? "Zama FHEVM verified: both shots missed — cover positions remain encrypted!"
          : "Zama FHEVM verified outcome via KMS signature proof.",
    };

    room.lastResolution = resolution;
    if (winner) {
      room.status = "finished";
      room.winner = winner;
    } else {
      room.round = params.round + 1;
    }
    return this.toSnapshot(room);
  }

  private resolveCurrentRound(room: RoomInternal): RoundResolution {
    const police = room.players.find((p) => p.role === "police");
    const thief = room.players.find((p) => p.role === "thief");
    if (!police?.pendingTurn || !thief?.pendingTurn) {
      throw new Error("Both players must submit turns before resolution.");
    }

    const shieldLane = randomInt(0, 3) as Lane;
    const pTurn = police.pendingTurn;
    const tTurn = thief.pendingTurn;

    const pMatchedThief = pTurn.aimLane === tTurn.moveLane;
    const tMatchedPolice = tTurn.aimLane === pTurn.moveLane;

    const thiefShielded = pMatchedThief && tTurn.moveLane === shieldLane;
    const policeShielded = tMatchedPolice && pTurn.moveLane === shieldLane;

    const policeHit = pMatchedThief && !thiefShielded;
    const thiefHit = tMatchedPolice && !policeShielded;

    if (policeHit) thief.hp = Math.max(0, thief.hp - 1);
    if (thiefHit) police.hp = Math.max(0, police.hp - 1);

    police.pendingTurn = null;
    thief.pendingTurn = null;

    let winner: Role | "draw" | null = null;
    if (police.hp <= 0 && thief.hp <= 0) winner = "draw";
    else if (thief.hp <= 0) winner = "police";
    else if (police.hp <= 0) winner = "thief";

    room.stats.roundsPlayed += 1;
    if (policeHit) room.stats.policeShotsHit += 1;
    else room.stats.thiefDodges += 1;
    if (thiefHit) room.stats.thiefShotsHit += 1;
    else room.stats.policeDodges += 1;
    if (policeShielded || thiefShielded) room.stats.shieldBlocks += 1;

    const resolution: RoundResolution = {
      round: room.round,
      policeAim: pTurn.aimLane,
      thiefAim: tTurn.aimLane,
      policeHit,
      thiefHit,
      policeBlockedByCover: !thiefHit,
      thiefBlockedByCover: !policeHit,
      policeShielded,
      thiefShielded,
      policeHp: police.hp,
      thiefHp: thief.hp,
      winner,
      fheVerified: false,
      revealedCoverNote:
        !policeHit && !thiefHit
          ? "Cover held strong — missed targets' true positions stayed secret!"
          : policeShielded || thiefShielded
            ? "Mystery barricade shield absorbed a direct hit!"
            : "Paint tag landed! Choose your next cover carefully.",
    };

    room.lastResolution = resolution;
    if (winner) {
      room.status = "finished";
      room.winner = winner;
    } else {
      room.round += 1;
    }
    return resolution;
  }

  public requestRematch(code: string, playerId: string): RoomSnapshot {
    const room = this.requireRoom(code);
    this.requirePlayer(room, playerId);

    room.status = "active";
    room.round = 1;
    room.lastResolution = null;
    room.winner = null;
    room.stats = {
      roundsPlayed: 0,
      policeShotsHit: 0,
      thiefShotsHit: 0,
      policeDodges: 0,
      thiefDodges: 0,
      shieldBlocks: 0,
      fheRoundsVerified: 0,
    };

    for (const p of room.players) {
      p.hp = INITIAL_HP;
      p.ammo = INITIAL_AMMO;
      p.submittedRound = 0;
      p.pendingTurn = null;
      p.ready = true;
    }

    return this.toSnapshot(room);
  }

  public markDisconnected(socketId: string): { code: string; snapshot: RoomSnapshot } | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return null;

    const player = room.players.find((p) => p.id === binding.playerId);
    if (player) {
      player.connected = false;
      player.socketId = null;
    }

    return { code: room.code, snapshot: this.toSnapshot(room) };
  }

  public leaveRoom(socketId: string): { code: string; snapshot: RoomSnapshot | null } {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { code: "", snapshot: null };
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return { code: binding.code, snapshot: null };

    room.players = room.players.filter((p) => p.id !== binding.playerId && p.id !== BOT_ID);
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return { code: room.code, snapshot: null };
    }
    room.status = "character-select";
    room.players.forEach((p) => {
      p.ready = false;
      p.hp = INITIAL_HP;
      p.submittedRound = 0;
      p.pendingTurn = null;
    });
    return { code: room.code, snapshot: this.toSnapshot(room) };
  }

  private validateLane(val: number): Lane {
    if (val !== 0 && val !== 1 && val !== 2) {
      throw new Error("Invalid lane selection: must be 0, 1, or 2.");
    }
    return val;
  }

  private requireRoom(code: string): RoomInternal {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) throw new Error("Room not found.");
    return room;
  }

  private requirePlayer(room: RoomInternal, playerId: string): PlayerState {
    const player = room.players.find((p) => p.id === playerId);
    if (!player) throw new Error("Player does not belong to this room.");
    return player;
  }
}
