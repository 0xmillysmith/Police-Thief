import React, { useState } from "react";
import { Check, Copy, Lock, Shield, Sparkles, ArrowLeft, Swords } from "lucide-react";
import { Role, RoomSnapshot } from "../types/game";
import { soundEngine } from "../audio/soundEngine";

interface CharacterSelectScreenProps {
  room: RoomSnapshot;
  myPlayerId: string;
  onSelectRole: (role: Role) => void;
  onToggleReady: () => void;
  onLeaveRoom: () => void;
  onCreateOnchainMatch: () => void;
  creatingOnchain: boolean;
}

export const CharacterSelectScreen: React.FC<CharacterSelectScreenProps> = ({
  room,
  myPlayerId,
  onSelectRole,
  onToggleReady,
  onLeaveRoom,
  onCreateOnchainMatch,
  creatingOnchain,
}) => {
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.id === myPlayerId);
  const opponent = room.players.find((p) => p.id !== myPlayerId);

  const policeOwner = room.players.find((p) => p.role === "police");
  const thiefOwner = room.players.find((p) => p.role === "thief");

  const copyCode = () => {
    void navigator.clipboard.writeText(room.code);
    soundEngine.playClick();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="rounded-3xl border border-white/15 bg-[#151e2e] p-6 shadow-2xl sm:p-8">
        {/* Room Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <button
              onClick={onLeaveRoom}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Lobby
            </button>
            <h1 className="font-arcade text-2xl font-bold text-white sm:text-3xl">
              CHOOSE YOUR CHARACTER
            </h1>
            <p className="text-xs text-slate-300">
              Balanced stats: 3 Hearts · 3 Street Cover Lanes · Simultaneous Encrypted Combat
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-2 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                Room Code
              </div>
              <div className="font-mono-code text-xl font-bold tracking-[0.2em] text-white">
                {room.code}
              </div>
            </div>
            <button
              onClick={copyCode}
              className="arcade-btn flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs font-bold text-white hover:bg-white/15"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy Code"}
            </button>
          </div>
        </div>

        {/* Opponent Waiting Notice */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0e1420] px-4 py-3 text-xs">
          <div className="flex items-center gap-2 text-slate-200">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                opponent ? "bg-emerald-400" : "animate-pulse bg-amber-400"
              }`}
            />
            {opponent ? (
              <span>
                Opponent joined: <strong className="text-white">{opponent.name}</strong>{" "}
                {opponent.ready ? "(Ready!)" : "(Choosing character...)"}
              </span>
            ) : (
              <span>Waiting for Player 2 to join with code {room.code}...</span>
            )}
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono-code text-[11px] uppercase text-amber-300">
            Mode: {room.mode}
          </span>
        </div>

        {/* Police vs Thief Cards */}
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {/* POLICE */}
          <div
            onClick={() => {
              if (!policeOwner || policeOwner.id === myPlayerId) {
                soundEngine.playClick();
                onSelectRole("police");
              }
            }}
            className={`group relative cursor-pointer overflow-hidden rounded-3xl border-2 p-5 transition ${
              me?.role === "police"
                ? "border-blue-400 bg-gradient-to-b from-blue-600/25 to-[#0e1420] shadow-xl shadow-blue-950/50"
                : policeOwner && policeOwner.id !== myPlayerId
                  ? "cursor-not-allowed border-white/10 bg-[#0e1420]/60 opacity-60"
                  : "border-white/15 bg-[#0e1420]/80 hover:border-blue-400/60"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-blue-500/20 px-3 py-1 font-arcade text-xs font-bold text-blue-300">
                LAW ENFORCEMENT
              </span>
              {policeOwner && (
                <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white">
                  {policeOwner.id === myPlayerId ? "YOUR PICK" : policeOwner.name}
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-col items-center sm:flex-row sm:items-center sm:gap-5">
              <img
                src="/assets/police-hero.png"
                alt="Officer Kofi"
                className="h-48 w-auto object-contain transition group-hover:scale-105"
              />
              <div>
                <h2 className="font-arcade text-2xl font-bold text-white">OFFICER KOFI</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Sharp urban patrol specialist armed with a high-velocity Cobalt Paint Carbine.
                </p>
                <div className="mt-3 space-y-1 text-xs text-slate-300">
                  <div>• Health: 3 Hearts</div>
                  <div>• Cover Speed: Standard Balanced</div>
                  <div>• Tag Color: Cobalt Electric Blue</div>
                </div>
              </div>
            </div>
          </div>

          {/* THIEF */}
          <div
            onClick={() => {
              if (!thiefOwner || thiefOwner.id === myPlayerId) {
                soundEngine.playClick();
                onSelectRole("thief");
              }
            }}
            className={`group relative cursor-pointer overflow-hidden rounded-3xl border-2 p-5 transition ${
              me?.role === "thief"
                ? "border-orange-400 bg-gradient-to-b from-orange-600/25 to-[#0e1420] shadow-xl shadow-orange-950/50"
                : thiefOwner && thiefOwner.id !== myPlayerId
                  ? "cursor-not-allowed border-white/10 bg-[#0e1420]/60 opacity-60"
                  : "border-white/15 bg-[#0e1420]/80 hover:border-orange-400/60"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-orange-500/20 px-3 py-1 font-arcade text-xs font-bold text-orange-300">
                STREET RUNNER
              </span>
              {thiefOwner && (
                <span className="rounded-full bg-orange-600 px-3 py-1 text-xs font-bold text-white">
                  {thiefOwner.id === myPlayerId ? "YOUR PICK" : thiefOwner.name}
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-col items-center sm:flex-row sm:items-center sm:gap-5">
              <img
                src="/assets/thief-hero.png"
                alt="Sly Tunde"
                className="h-48 w-auto object-contain transition group-hover:scale-105"
              />
              <div>
                <h2 className="font-arcade text-2xl font-bold text-white">SLY TUNDE</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Nimble street trickster equipped with a compact Sunset-Orange Paint Blaster.
                </p>
                <div className="mt-3 space-y-1 text-xs text-slate-300">
                  <div>• Health: 3 Hearts</div>
                  <div>• Cover Speed: Standard Balanced</div>
                  <div>• Tag Color: Solar Burnt Orange</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Onchain Match Init Notice if FHEVM Mode */}
        {room.mode === "fhevm" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-100">
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                {room.onchainMatchId
                  ? `Sepolia FHEVM Match Linked (#${room.onchainMatchId})`
                  : "Initialize the encrypted Sepolia match contract before locking in."}
              </span>
            </div>
            {!room.onchainMatchId && opponent && (
              <button
                onClick={onCreateOnchainMatch}
                disabled={creatingOnchain}
                className="arcade-btn flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 disabled:opacity-50"
              >
                <Shield className="h-3.5 w-3.5" />
                {creatingOnchain ? "Creating Onchain..." : "Initialize Sepolia Match"}
              </button>
            )}
          </div>
        )}

        {/* Ready Button */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Sparkles className="h-4 w-4 text-amber-400" />
            Both characters share identical HP and firepower — skill &amp; reads decide the winner!
          </div>

          <button
            disabled={!me?.role}
            onClick={() => {
              soundEngine.playLockIn();
              onToggleReady();
            }}
            className={`arcade-btn flex items-center gap-2 rounded-2xl border-b-4 px-8 py-3.5 font-arcade text-base font-bold uppercase tracking-wider transition disabled:opacity-50 ${
              me?.ready
                ? "border-emerald-700 bg-emerald-500 text-slate-950"
                : "border-amber-600 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950"
            }`}
          >
            <Swords className="h-5 w-5" />
            {me?.ready ? "Ready! Waiting..." : "Lock In & Ready"}
          </button>
        </div>
      </div>
    </div>
  );
};
