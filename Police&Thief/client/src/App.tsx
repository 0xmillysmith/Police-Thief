import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { Navbar } from "./components/Navbar";
import { LandingScreen } from "./components/LandingScreen";
import { LobbyScreen } from "./components/LobbyScreen";
import { CharacterSelectScreen } from "./components/CharacterSelectScreen";
import { GameArena } from "./components/GameArena";
import { ResultsScreen } from "./components/ResultsScreen";
import { HowToPlayModal } from "./components/HowToPlayModal";
import { Lane, MatchMode, Role, RoomSnapshot, Screen, WalletState } from "./types/game";
import {
  connectMetaMask,
  createOnchainMatch,
  getFhevmInstance,
  SEPOLIA_CHAIN_ID,
  submitEncryptedMoveOnchain,
  switchToSepolia,
} from "./blockchain/fhevmClient";
import { soundEngine } from "./audio/soundEngine";

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? "http://localhost:3001" : "");

function getOrCreatePlayerId(): string {
  const key = "police_thief_player_id";
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const created = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  sessionStorage.setItem(key, created);
  return created;
}

export const App: React.FC = () => {
  const myPlayerId = useMemo(() => getOrCreatePlayerId(), []);
  const socketRef = useRef<Socket | null>(null);

  const [screen, setScreen] = useState<Screen>("landing");
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [playerName, setPlayerName] = useState("OfficerKofi");
  const [serverConnected, setServerConnected] = useState(false);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [creatingOnchain, setCreatingOnchain] = useState(false);
  const [submittingFhe, setSubmittingFhe] = useState(false);
  const [fheStatusText, setFheStatusText] = useState<string | null>(null);

  const [wallet, setWallet] = useState<WalletState>({
    address: null,
    chainId: null,
    connecting: false,
    fheReady: false,
    fheStatus: "Not connected",
    error: null,
  });

  // Connect Socket.IO once
  useEffect(() => {
    if (!SERVER_URL) {
      setError(
        "Multiplayer server URL is not configured. Set VITE_SERVER_URL in the frontend deployment."
      );
      return;
    }

    const socket = io(SERVER_URL, { transports: ["websocket", "polling"] });
    socketRef.current = socket;

    socket.on("connect", () => setServerConnected(true));
    socket.on("disconnect", () => setServerConnected(false));
    socket.on("room:state", (snapshot: RoomSnapshot) => {
      setRoom(snapshot);
      if (snapshot.status === "character-select" || snapshot.status === "waiting") {
        setScreen("character-select");
      } else if (snapshot.status === "active" || snapshot.status === "resolving") {
        setScreen("arena");
      } else if (snapshot.status === "finished") {
        setScreen("results");
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Victory / defeat sound on match end
  useEffect(() => {
    if (screen !== "results" || !room?.winner) return;
    const myRole = room.players.find((p) => p.id === myPlayerId)?.role;
    if (room.winner === myRole) {
      soundEngine.playVictory();
    } else {
      soundEngine.playDefeat();
    }
  }, [screen, room, myPlayerId]);

  const handleConnectWallet = async () => {
    setWallet((w) => ({ ...w, connecting: true, error: null }));
    try {
      const { address, chainId } = await connectMetaMask();
      let fheReady = false;
      let fheStatus = "Connected";
      if (chainId === SEPOLIA_CHAIN_ID) {
        try {
          await getFhevmInstance();
          fheReady = true;
          fheStatus = "Zama FHEVM Ready";
        } catch {
          fheStatus = "Sepolia Connected";
        }
      } else {
        fheStatus = "Switch to Sepolia";
      }
      setWallet({ address, chainId, connecting: false, fheReady, fheStatus, error: null });
    } catch (err) {
      setWallet((w) => ({
        ...w,
        connecting: false,
        error: err instanceof Error ? err.message : "Wallet connection failed",
      }));
    }
  };

  const handleSwitchSepolia = async () => {
    try {
      await switchToSepolia();
      await handleConnectWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch network");
    }
  };

  const handleCreateRoom = (mode: MatchMode) => {
    setError(null);
    socketRef.current?.emit(
      "room:create",
      {
        playerId: myPlayerId,
        playerName,
        walletAddress: wallet.address,
        mode,
      },
      (res: { ok: boolean; room?: RoomSnapshot; error?: string }) => {
        if (!res.ok) {
          setError(res.error ?? "Failed to create room");
        } else if (res.room) {
          setRoom(res.room);
          setScreen("character-select");
        }
      }
    );
  };

  const handleJoinRoom = (code: string) => {
    setError(null);
    socketRef.current?.emit(
      "room:join",
      {
        code,
        playerId: myPlayerId,
        playerName,
        walletAddress: wallet.address,
      },
      (res: { ok: boolean; room?: RoomSnapshot; error?: string }) => {
        if (!res.ok) {
          setError(res.error ?? "Failed to join room");
        } else if (res.room) {
          setRoom(res.room);
          setScreen("character-select");
        }
      }
    );
  };

  const handleSelectRole = (role: Role) => {
    if (!room) return;
    socketRef.current?.emit(
      "room:select-role",
      { code: room.code, playerId: myPlayerId, role },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setError(res.error ?? "Could not change role");
      }
    );
  };

  const handleToggleReady = () => {
    if (!room) return;
    socketRef.current?.emit(
      "room:ready",
      { code: room.code, playerId: myPlayerId },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) setError(res.error ?? "Could not toggle ready");
      }
    );
  };

  const handleCreateOnchainMatch = async () => {
    if (!room) return;
    const me = room.players.find((p) => p.id === myPlayerId);
    const opponent = room.players.find((p) => p.id !== myPlayerId);
    if (!opponent?.walletAddress) {
      setError("Opponent must connect their Sepolia wallet first.");
      return;
    }
    setCreatingOnchain(true);
    setError(null);
    try {
      const { matchId } = await createOnchainMatch(
        opponent.walletAddress,
        me?.role === "police"
      );
      socketRef.current?.emit("room:link-onchain", {
        code: room.code,
        playerId: myPlayerId,
        onchainMatchId: matchId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onchain match initialization failed");
    } finally {
      setCreatingOnchain(false);
    }
  };

  const handleSubmitTurn = useCallback(
    async (moveLane: Lane, aimLane: Lane) => {
      if (!room) return;
      if (room.mode === "fhevm" && room.onchainMatchId && wallet.address) {
        setSubmittingFhe(true);
        setFheStatusText("Encrypting tactical move with Zama FHEVM...");
        try {
          const res = await submitEncryptedMoveOnchain({
            matchId: room.onchainMatchId,
            playerAddress: wallet.address,
            moveLane,
            aimLane,
            onStatus: setFheStatusText,
          });
          socketRef.current?.emit("match:fhe-submitted", {
            code: room.code,
            playerId: myPlayerId,
            round: room.round,
          });
          if (!res.awaitingReveal && res.resolved) {
            socketRef.current?.emit("match:fhe-resolved", {
              code: room.code,
              playerId: myPlayerId,
              ...res.resolved,
            });
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : "FHEVM transaction failed");
        } finally {
          setSubmittingFhe(false);
          setFheStatusText(null);
        }
        return;
      }

      socketRef.current?.emit(
        "match:submit-turn",
        { code: room.code, playerId: myPlayerId, moveLane, aimLane },
        (res: { ok: boolean; error?: string }) => {
          if (!res.ok) setError(res.error ?? "Failed to submit move");
        }
      );
    },
    [room, wallet.address, myPlayerId]
  );

  const handleLeaveRoom = () => {
    socketRef.current?.emit("room:leave");
    setRoom(null);
    setScreen("lobby");
  };

  const handleRematch = () => {
    if (!room) return;
    socketRef.current?.emit("match:rematch", { code: room.code, playerId: myPlayerId });
  };

  const myRole: Role =
    room?.players.find((p) => p.id === myPlayerId)?.role ?? "police";

  return (
    <div className="min-h-screen bg-[#0e1420] text-[#f8f4ec]">
      <Navbar
        wallet={wallet}
        onConnectWallet={handleConnectWallet}
        onSwitchSepolia={handleSwitchSepolia}
        onOpenHowToPlay={() => setHowToPlayOpen(true)}
        onGoHome={() => {
          if (room) handleLeaveRoom();
          setScreen("landing");
        }}
        inGame={screen === "arena"}
      />

      {error && screen !== "lobby" && (
        <div className="mx-auto mt-3 max-w-4xl px-4">
          <div className="flex items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="font-bold underline">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {screen === "landing" && (
        <LandingScreen
          wallet={wallet}
          onPlayNow={() => setScreen("lobby")}
          onConnectWallet={handleConnectWallet}
          onOpenHowToPlay={() => setHowToPlayOpen(true)}
        />
      )}

      {screen === "lobby" && (
        <LobbyScreen
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          serverConnected={serverConnected}
          wallet={wallet}
          onConnectWallet={handleConnectWallet}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          error={error}
        />
      )}

      {screen === "character-select" && room && (
        <CharacterSelectScreen
          room={room}
          myPlayerId={myPlayerId}
          onSelectRole={handleSelectRole}
          onToggleReady={handleToggleReady}
          onLeaveRoom={handleLeaveRoom}
          onCreateOnchainMatch={handleCreateOnchainMatch}
          creatingOnchain={creatingOnchain}
        />
      )}

      {screen === "arena" && room && (
        <GameArena
          room={room}
          myPlayerId={myPlayerId}
          myRole={myRole}
          submittingFhe={submittingFhe}
          fheStatusText={fheStatusText}
          onSubmitTurn={handleSubmitTurn}
        />
      )}

      {screen === "results" && room && (
        <ResultsScreen
          room={room}
          myRole={myRole}
          onRematch={handleRematch}
          onReturnToLobby={handleLeaveRoom}
        />
      )}

      <HowToPlayModal open={howToPlayOpen} onClose={() => setHowToPlayOpen(false)} />
    </div>
  );
};

export default App;
