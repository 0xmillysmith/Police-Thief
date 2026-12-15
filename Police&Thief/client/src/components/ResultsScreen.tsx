import React from "react";
import { Trophy, RotateCcw, Home, Shield, Lock, Target, Sparkles, Heart } from "lucide-react";
import { Role, RoomSnapshot } from "../types/game";
import { soundEngine } from "../audio/soundEngine";

interface ResultsScreenProps {
  room: RoomSnapshot;
  myRole: Role;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  room,
  myRole,
  onRematch,
  onReturnToLobby,
}) => {
  const police = room.players.find((p) => p.role === "police");
  const thief = room.players.find((p) => p.role === "thief");
  const iWon = room.winner === myRole;
  const isDraw = room.winner === "draw";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="overflow-hidden rounded-3xl border border-white/15 bg-[#151e2e] shadow-2xl">
        <div
          className={`px-6 py-8 text-center ${
            isDraw
              ? "bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800"
              : iWon
                ? "bg-gradient-to-r from-emerald-900/70 via-amber-900/50 to-emerald-900/70"
                : "bg-gradient-to-r from-rose-950/80 via-slate-900 to-rose-950/80"
          }`}
        >
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/20">
            <Trophy className="h-8 w-8 text-amber-300" />
          </div>
          <h1 className="font-arcade text-3xl font-bold tracking-wider text-white sm:text-4xl">
            {isDraw ? "DOUBLE KNOCKOUT!" : iWon ? "VICTORY ON THE ROAD!" : "TAGGED OUT!"}
          </h1>
          <p className="mt-2 text-sm text-slate-200">
            {isDraw
              ? "Both rivals landed their final paint shot in the same round!"
              : room.winner === "police"
                ? `${police?.name ?? "Officer Kofi"} (Police) secured the street!`
                : `${thief?.name ?? "Sly Tunde"} (Thief) slipped past the blockade!`}
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {/* Scoreboard */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-4 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4">
              <img
                src="/assets/police-avatar.png"
                alt="Police"
                className="h-14 w-14 rounded-2xl border border-blue-400/40 object-cover"
              />
              <div>
                <div className="font-arcade text-sm font-bold text-blue-300">
                  POLICE · {police?.name ?? "Officer Kofi"}
                </div>
                <div className="mt-1 flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      className={`h-4 w-4 ${
                        i < (police?.hp ?? 0)
                          ? "fill-rose-500 text-rose-500"
                          : "text-slate-600 opacity-35"
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  Hits Landed: {room.stats.policeShotsHit} · Dodges: {room.stats.policeDodges}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-orange-500/30 bg-orange-500/10 p-4">
              <img
                src="/assets/thief-avatar.png"
                alt="Thief"
                className="h-14 w-14 rounded-2xl border border-orange-400/40 object-cover"
              />
              <div>
                <div className="font-arcade text-sm font-bold text-orange-300">
                  THIEF · {thief?.name ?? "Sly Tunde"}
                </div>
                <div className="mt-1 flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <Heart
                      key={i}
                      className={`h-4 w-4 ${
                        i < (thief?.hp ?? 0)
                          ? "fill-rose-500 text-rose-500"
                          : "text-slate-600 opacity-35"
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  Hits Landed: {room.stats.thiefShotsHit} · Dodges: {room.stats.thiefDodges}
                </div>
              </div>
            </div>
          </div>

          {/* Match Stats */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#0e1420] p-3.5 text-center">
              <Target className="mx-auto h-4 w-4 text-amber-400" />
              <div className="mt-1 font-arcade text-xl font-bold text-white">
                {room.stats.roundsPlayed}
              </div>
              <div className="text-[11px] text-slate-400">Rounds Fought</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0e1420] p-3.5 text-center">
              <Shield className="mx-auto h-4 w-4 text-blue-400" />
              <div className="mt-1 font-arcade text-xl font-bold text-white">
                {room.stats.shieldBlocks}
              </div>
              <div className="text-[11px] text-slate-400">Shield Blocks</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0e1420] p-3.5 text-center">
              <Lock className="mx-auto h-4 w-4 text-emerald-400" />
              <div className="mt-1 font-arcade text-xl font-bold text-white">
                {room.stats.fheRoundsVerified}
              </div>
              <div className="text-[11px] text-slate-400">FHE Verified Rounds</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0e1420] p-3.5 text-center">
              <Sparkles className="mx-auto h-4 w-4 text-orange-400" />
              <div className="mt-1 font-arcade text-xl font-bold text-white">100%</div>
              <div className="text-[11px] text-slate-400">Misses Kept Private</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => {
                soundEngine.playMatchStart();
                onRematch();
              }}
              className="arcade-btn flex items-center gap-2 rounded-2xl border-b-4 border-amber-600 bg-gradient-to-r from-amber-400 to-orange-500 px-7 py-3.5 font-arcade text-sm font-bold uppercase tracking-wider text-slate-950"
            >
              <RotateCcw className="h-4 w-4" />
              Rematch
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onReturnToLobby();
              }}
              className="arcade-btn flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-7 py-3.5 font-arcade text-sm font-bold uppercase tracking-wider text-white hover:bg-white/15"
            >
              <Home className="h-4 w-4" />
              Return to Lobby
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
