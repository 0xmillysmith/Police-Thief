import React, { useState } from "react";
import { Plus, LogIn, Lock, Zap, Bot, Wifi, WifiOff, AlertCircle } from "lucide-react";
import { MatchMode, WalletState } from "../types/game";
import { soundEngine } from "../audio/soundEngine";

interface LobbyScreenProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  serverConnected: boolean;
  wallet: WalletState;
  onConnectWallet: () => void;
  onCreateRoom: (mode: MatchMode) => void;
  onJoinRoom: (code: string) => void;
  error: string | null;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  playerName,
  onPlayerNameChange,
  serverConnected,
  wallet,
  onConnectWallet,
  onCreateRoom,
  onJoinRoom,
  error,
}) => {
  const [selectedMode, setSelectedMode] = useState<MatchMode>("arcade");
  const [joinCode, setJoinCode] = useState("");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="rounded-3xl border border-white/15 bg-[#151e2e] p-6 shadow-2xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
          <div>
            <h1 className="font-arcade text-2xl font-bold tracking-wide text-white sm:text-3xl">
              MATCH LOBBY
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Create a room or enter a 6-character code to face an opponent on the street.
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
              serverConnected
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/40 bg-rose-500/15 text-rose-300"
            }`}
          >
            {serverConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {serverConnected ? "Multiplayer Server Online" : "Connecting to Server..."}
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Player Callsign */}
        <div className="mt-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
            Your Street Callsign
          </label>
          <input
            type="text"
            maxLength={18}
            value={playerName}
            onChange={(e) => onPlayerNameChange(e.target.value)}
            placeholder="e.g. LagosRanger"
            className="mt-2 w-full rounded-2xl border border-white/15 bg-[#0e1420] px-4 py-3 text-sm font-semibold text-white outline-none transition focus:border-amber-400"
          />
        </div>

        {/* Mode Selection */}
        <div className="mt-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
            Select Match Mode
          </label>
          <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedMode("arcade");
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                selectedMode === "arcade"
                  ? "border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-950/30"
                  : "border-white/10 bg-[#0e1420]/70 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2 font-arcade text-sm font-bold text-amber-300">
                <Zap className="h-4 w-4" /> 2P Arcade PvP
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Real-time 2-player Socket.IO duel with server-sealed hidden moves. Instant rounds!
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedMode("fhevm");
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                selectedMode === "fhevm"
                  ? "border-emerald-400 bg-emerald-500/15 shadow-lg shadow-emerald-950/30"
                  : "border-white/10 bg-[#0e1420]/70 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2 font-arcade text-sm font-bold text-emerald-300">
                <Lock className="h-4 w-4" /> Sepolia FHEVM PvP
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                2-player onchain Zama FHEVM duel. Encrypted inputs (<code className="text-emerald-200">euint8</code>) + KMS proofs!
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedMode("practice");
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                selectedMode === "practice"
                  ? "border-blue-400 bg-blue-500/15 shadow-lg shadow-blue-950/30"
                  : "border-white/10 bg-[#0e1420]/70 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2 font-arcade text-sm font-bold text-blue-300">
                <Bot className="h-4 w-4" /> Practice Drill
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Solo warm-up against a randomized street bot before challenging a live opponent.
              </p>
            </button>
          </div>

          {selectedMode === "fhevm" && !wallet.address && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              <span>Connect MetaMask on Sepolia to submit encrypted moves onchain.</span>
              <button
                type="button"
                onClick={onConnectWallet}
                className="rounded-xl bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
              >
                Connect Wallet
              </button>
            </div>
          )}
        </div>

        {/* Create vs Join Actions */}
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0e1420]/80 p-5">
            <h2 className="font-arcade text-base font-bold text-white">HOST A NEW MATCH</h2>
            <p className="mt-1 text-xs text-slate-400">
              Generate a shareable room code and pick Police or Thief first.
            </p>
            <button
              type="button"
              disabled={!serverConnected || !playerName.trim()}
              onClick={() => {
                soundEngine.playClick();
                onCreateRoom(selectedMode);
              }}
              className="arcade-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-600 bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-3.5 font-arcade text-sm font-bold uppercase tracking-wider text-slate-950 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Create Room
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0e1420]/80 p-5">
            <h2 className="font-arcade text-base font-bold text-white">JOIN WITH ROOM CODE</h2>
            <p className="mt-1 text-xs text-slate-400">
              Enter your friend&apos;s 6-character code to enter their match room.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                placeholder="AB12CD"
                className="font-mono-code w-full rounded-2xl border border-white/15 bg-[#161f30] px-4 py-3 text-center text-base font-bold tracking-[0.25em] text-amber-300 uppercase outline-none focus:border-blue-400"
              />
              <button
                type="button"
                disabled={!serverConnected || joinCode.length < 4 || !playerName.trim()}
                onClick={() => {
                  soundEngine.playClick();
                  onJoinRoom(joinCode);
                }}
                className="arcade-btn flex shrink-0 items-center gap-1.5 rounded-2xl border-b-4 border-blue-800 bg-blue-600 px-5 py-3 font-arcade text-sm font-bold uppercase text-white disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                Join
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
