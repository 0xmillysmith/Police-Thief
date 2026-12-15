import http from "node:http";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import * as dotenv from "dotenv";
import { RoomManager } from "./roomManager.js";
import { Lane, MatchMode, Role } from "./types.js";

dotenv.config({ path: "../.env" });

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN.split(","), credentials: true }));
app.use(express.json());

const roomManager = new RoomManager();

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "police-and-thief-multiplayer", timestamp: Date.now() });
});

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN.split(","),
    methods: ["GET", "POST"],
    credentials: true,
  },
});

io.on("connection", (socket) => {
  socket.on(
    "room:create",
    (
      payload: { playerId: string; playerName: string; walletAddress?: string | null; mode?: MatchMode },
      ack?: (res: { ok: boolean; room?: unknown; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.createRoom({
          playerId: payload.playerId,
          socketId: socket.id,
          playerName: payload.playerName,
          walletAddress: payload.walletAddress ?? null,
          mode: payload.mode ?? "arcade",
        });
        void socket.join(snapshot.code);
        ack?.({ ok: true, room: snapshot });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Failed to create room" });
      }
    }
  );

  socket.on(
    "room:join",
    (
      payload: { code: string; playerId: string; playerName: string; walletAddress?: string | null },
      ack?: (res: { ok: boolean; room?: unknown; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.joinRoom({
          code: payload.code,
          playerId: payload.playerId,
          socketId: socket.id,
          playerName: payload.playerName,
          walletAddress: payload.walletAddress ?? null,
        });
        void socket.join(snapshot.code);
        ack?.({ ok: true, room: snapshot });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Failed to join room" });
      }
    }
  );

  socket.on(
    "room:select-role",
    (
      payload: { code: string; playerId: string; role: Role },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.selectRole(payload.code, payload.playerId, payload.role);
        ack?.({ ok: true });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Role update failed" });
      }
    }
  );

  socket.on(
    "room:ready",
    (
      payload: { code: string; playerId: string },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.toggleReady(payload.code, payload.playerId);
        ack?.({ ok: true });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Ready failed" });
      }
    }
  );

  socket.on(
    "room:link-onchain",
    (
      payload: { code: string; playerId: string; onchainMatchId: string },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.setOnchainMatchId(
          payload.code,
          payload.playerId,
          payload.onchainMatchId
        );
        ack?.({ ok: true });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Link failed" });
      }
    }
  );

  socket.on(
    "match:submit-turn",
    (
      payload: { code: string; playerId: string; moveLane: Lane; aimLane: Lane },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const { snapshot } = roomManager.submitTurn({
          code: payload.code,
          playerId: payload.playerId,
          moveLane: payload.moveLane,
          aimLane: payload.aimLane,
        });
        ack?.({ ok: true });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Submit failed" });
      }
    }
  );

  socket.on(
    "match:fhe-submitted",
    (
      payload: { code: string; playerId: string; round: number },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const room = roomManager.getRoom(payload.code);
        if (!room) throw new Error("Room not found");
        const p = room.players.find((x) => x.id === payload.playerId);
        if (!p) throw new Error("Player not in room");
        p.submittedRound = payload.round;
        ack?.({ ok: true });
        io.to(room.code).emit("room:state", roomManager.toSnapshot(room));
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Sync failed" });
      }
    }
  );

  socket.on(
    "match:fhe-resolved",
    (
      payload: {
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
      },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.applyOnchainResolution(payload);
        ack?.({ ok: true });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Resolution sync failed" });
      }
    }
  );

  socket.on(
    "match:rematch",
    (
      payload: { code: string; playerId: string },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const snapshot = roomManager.requestRematch(payload.code, payload.playerId);
        ack?.({ ok: true });
        io.to(snapshot.code).emit("room:state", snapshot);
      } catch (err) {
        ack?.({ ok: false, error: err instanceof Error ? err.message : "Rematch failed" });
      }
    }
  );

  socket.on("room:leave", () => {
    const { code, snapshot } = roomManager.leaveRoom(socket.id);
    if (code) {
      void socket.leave(code);
      if (snapshot) io.to(code).emit("room:state", snapshot);
    }
  });

  socket.on("disconnect", () => {
    const res = roomManager.markDisconnected(socket.id);
    if (res) {
      io.to(res.code).emit("room:state", res.snapshot);
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`POLICE & THIEF multiplayer server listening on http://localhost:${PORT}`);
});
