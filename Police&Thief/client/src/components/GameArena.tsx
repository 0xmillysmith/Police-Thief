import React, { useEffect, useState } from "react";
import { Crosshair, Lock, Shield, Flame, Loader2, ArrowLeft, ArrowRight, Heart } from "lucide-react";
import { Lane, Role, RoomSnapshot, RoundResolution } from "../types/game";
import { ArenaCanvas } from "../engine/ArenaCanvas";
import { soundEngine } from "../audio/soundEngine";

interface GameArenaProps {
  room: RoomSnapshot;
  myPlayerId: string;
  myRole: Role;
  submittingFhe: boolean;
  fheStatusText: string | null;
  onSubmitTurn: (moveLane: Lane, aimLane: Lane) => void;
}

const LANE_LABELS: Record<Lane, string> = {
  0: "Concrete Block",
  1: "Sandbag Wall",
  2: "Road Barrier",
};

export const GameArena: React.FC<GameArenaProps> = ({
  room,
  myPlayerId,
  myRole,
  submittingFhe,
  fheStatusText,
  onSubmitTurn,
}) => {
  const [moveLane, setMoveLane] = useState<Lane>(1);
  const [aimLane, setAimLane] = useState<Lane>(1);
  const [activeResolution, setActiveResolution] = useState<RoundResolution | null>(null);
  const [bannerText, setBannerText] = useState<string | null>(null);

  const me = room.players.find((p) => p.id === myPlayerId);
  const opponent = room.players.find((p) => p.id !== myPlayerId);
  const police = room.players.find((p) => p.role === "police");
  const thief = room.players.find((p) => p.role === "thief");

  const alreadySubmitted = (me?.submittedRound ?? 0) >= room.round;
  const opponentSubmitted = (opponent?.submittedRound ?? 0) >= room.round;

  useEffect(() => {
    if (!room.lastResolution) return;
    setActiveResolution(room.lastResolution);
    const res = room.lastResolution;
    const iHit = myRole === "police" ? res.policeHit : res.thiefHit;
    const iWasHit = myRole === "police" ? res.thiefHit : res.policeHit;
    const iShielded = myRole === "police" ? res.policeShielded : res.thiefShielded;

    if (iHit && !iWasHit) {
      setBannerText("DIRECT TAG! Clean hit on rival cover.");
    } else if (!iHit && iWasHit) {
      setBannerText("HIT TAKEN! Rival tagged your barricade.");
    } else if (iShielded) {
      setBannerText("SHIELD BLOCK! Reinforced lane absorbed incoming shot.");
    } else if (iHit && iWasHit) {
      setBannerText("DOUBLE HIT! Both rivals landed shots.");
    } else {
      setBannerText("COVER HELD! Missed positions remain secret.");
    }
  }, [room.lastResolution, myRole]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (alreadySubmitted || submittingFhe || activeResolution) return;
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        soundEngine.playMove();
        setMoveLane((prev) => (Math.max(0, prev - 1) as Lane));
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        soundEngine.playMove();
        setMoveLane((prev) => (Math.min(2, prev + 1) as Lane));
      } else if (e.key === "1" || e.key === "2" || e.key === "3") {
        soundEngine.playClick();
        setAimLane((Number(e.key) - 1) as Lane);
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        soundEngine.playLockIn();
        onSubmitTurn(moveLane, aimLane);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alreadySubmitted, submittingFhe, activeResolution, moveLane, aimLane, onSubmitTurn]);

  const handleFire = () => {
    if (alreadySubmitted || submittingFhe || activeResolution) return;
    soundEngine.playLockIn();
    onSubmitTurn(moveLane, aimLane);
  };

  const renderHearts = (hp: number, colorClass: string) => (
    <div className="mt-1 flex items-center gap-1.5">
      {[0, 1, 2].map((i) => {
        const active = i < hp;
        return (
          <Heart
            key={i}
            className={`h-4 w-4 transition-all duration-300 sm:h-4.5 sm:w-4.5 ${
              active ? `${colorClass} fill-current drop-shadow` : "text-slate-600 opacity-35"
            }`}
          />
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-3 py-3 sm:px-4 sm:py-5">
      {/* Realistic Tactical HUD Bar */}
      <div className="mb-3 grid grid-cols-3 items-center gap-2 rounded-2xl border border-white/15 bg-gradient-to-b from-[#1a2437] to-[#111827] px-3 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] sm:px-5">
        {/* Left: Police */}
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <img
              src="/assets/police-avatar.png"
              alt="Police"
              className={`h-11 w-11 rounded-xl border-2 bg-slate-900 object-cover shadow-md sm:h-12 sm:w-12 ${
                myRole === "police" ? "border-blue-400 ring-2 ring-blue-500/30" : "border-white/20"
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="truncate font-arcade text-xs font-bold tracking-wide text-blue-200 sm:text-sm">
              {police?.name ?? "Officer Kofi"}{" "}
              {myRole === "police" && (
                <span className="ml-1 rounded bg-blue-500/25 px-1.5 py-0.5 text-[10px] text-blue-300">
                  YOU
                </span>
              )}
            </div>
            {renderHearts(police?.hp ?? 3, "text-rose-500")}
          </div>
        </div>

        {/* Center: Match Round & Encryption Telemetry */}
        <div className="flex flex-col items-center justify-center text-center">
          <div className="rounded-lg border border-amber-400/25 bg-black/35 px-3 py-0.5 font-arcade text-xs font-bold tracking-widest text-amber-300 sm:text-sm">
            ROUND {room.round}
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 font-mono-code text-[10px] font-semibold text-emerald-300">
            <Lock className="h-3 w-3" />
            {room.mode === "fhevm" ? "FHEVM ENCRYPTED" : "SEALED MOVES"}
          </div>
        </div>

        {/* Right: Thief */}
        <div className="flex items-center justify-end gap-3 text-right">
          <div className="min-w-0">
            <div className="truncate font-arcade text-xs font-bold tracking-wide text-orange-200 sm:text-sm">
              {myRole === "thief" && (
                <span className="mr-1 rounded bg-orange-500/25 px-1.5 py-0.5 text-[10px] text-orange-300">
                  YOU
                </span>
              )}
              {thief?.name ?? "Sly Tunde"}
            </div>
            <div className="flex justify-end">{renderHearts(thief?.hp ?? 3, "text-rose-500")}</div>
          </div>
          <img
            src="/assets/thief-avatar.png"
            alt="Thief"
            className={`h-11 w-11 shrink-0 rounded-xl border-2 bg-slate-900 object-cover shadow-md sm:h-12 sm:w-12 ${
              myRole === "thief" ? "border-orange-400 ring-2 ring-orange-500/30" : "border-white/20"
            }`}
          />
        </div>
      </div>

      {/* Main 16:9 Road Arena */}
      <div className="relative">
        <ArenaCanvas
          myRole={myRole}
          selectedMove={moveLane}
          selectedAim={aimLane}
          lockedIn={alreadySubmitted || submittingFhe}
          resolution={activeResolution}
          onSelectMove={setMoveLane}
          onSelectAim={setAimLane}
          onResolutionAnimationDone={() => setActiveResolution(null)}
        />

        {/* Floating Status Banner */}
        {(bannerText || alreadySubmitted || submittingFhe) && (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3">
            <div className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-slate-950/85 px-4 py-1.5 text-xs font-semibold text-slate-100 shadow-xl backdrop-blur-md">
              {submittingFhe ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                  <span>{fheStatusText ?? "Encrypting move with Zama FHEVM..."}</span>
                </>
              ) : alreadySubmitted && !activeResolution ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    {opponentSubmitted
                      ? "Resolving round..."
                      : "Move locked! Waiting for rival..."}
                  </span>
                </>
              ) : (
                <span>{bannerText}</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tactical Street Control Console */}
      <div className="mt-3 grid gap-3 rounded-2xl border border-white/15 bg-gradient-to-b from-[#182234] to-[#111827] p-3.5 shadow-xl sm:grid-cols-12 sm:items-center">
        {/* Move Cover Controls */}
        <div className="sm:col-span-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-300">
            <span className="flex items-center gap-1.5 text-blue-300">
              <Shield className="h-3.5 w-3.5" /> Cover Position
            </span>
            <span className="font-mono-code text-[10px] text-slate-400">{LANE_LABELS[moveLane]}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={alreadySubmitted || submittingFhe}
              onClick={() => {
                soundEngine.playMove();
                setMoveLane((p) => (Math.max(0, p - 1) as Lane));
              }}
              className="rounded-xl border border-white/15 bg-slate-800/80 p-2.5 text-slate-100 hover:bg-slate-700 disabled:opacity-40"
              aria-label="Move Left"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            {([0, 1, 2] as Lane[]).map((lane) => (
              <button
                key={lane}
                type="button"
                disabled={alreadySubmitted || submittingFhe}
                onClick={() => {
                  soundEngine.playMove();
                  setMoveLane(lane);
                }}
                className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                  moveLane === lane
                    ? "border-blue-400 bg-blue-600 text-white shadow-inner"
                    : "border-white/10 bg-[#0d1320] text-slate-300 hover:bg-white/10"
                }`}
              >
                {lane === 0 ? "Left" : lane === 1 ? "Center" : "Right"}
              </button>
            ))}
            <button
              type="button"
              disabled={alreadySubmitted || submittingFhe}
              onClick={() => {
                soundEngine.playMove();
                setMoveLane((p) => (Math.min(2, p + 1) as Lane));
              }}
              className="rounded-xl border border-white/15 bg-slate-800/80 p-2.5 text-slate-100 hover:bg-slate-700 disabled:opacity-40"
              aria-label="Move Right"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Aim Target Controls */}
        <div className="sm:col-span-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-300">
            <span className="flex items-center gap-1.5 text-rose-300">
              <Crosshair className="h-3.5 w-3.5" /> Aim Line
            </span>
            <span className="font-mono-code text-[10px] text-slate-400">{LANE_LABELS[aimLane]}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([0, 1, 2] as Lane[]).map((lane) => (
              <button
                key={lane}
                type="button"
                disabled={alreadySubmitted || submittingFhe}
                onClick={() => {
                  soundEngine.playClick();
                  setAimLane(lane);
                }}
                className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                  aimLane === lane
                    ? "border-rose-400 bg-rose-600 text-white shadow-inner"
                    : "border-white/10 bg-[#0d1320] text-slate-300 hover:bg-white/10"
                }`}
              >
                Lane {lane + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Fire Trigger */}
        <div className="sm:col-span-4">
          <button
            type="button"
            disabled={alreadySubmitted || submittingFhe || Boolean(activeResolution)}
            onClick={handleFire}
            className="arcade-btn flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-amber-600 bg-gradient-to-r from-amber-400 via-orange-400 to-orange-500 px-6 py-3.5 font-arcade text-base font-bold uppercase tracking-wider text-slate-950 shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submittingFhe ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Flame className="h-5 w-5 fill-slate-950" />
            )}
            {alreadySubmitted ? "LOCKED IN ✓" : submittingFhe ? "Encrypting..." : "FIRE SHOT"}
          </button>
        </div>
      </div>

      {/* Latest Round Log */}
      {room.lastResolution && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b101b]/90 px-4 py-2 text-xs text-slate-300">
          <span>
            <strong className="text-amber-300">Round {room.lastResolution.round}:</strong>{" "}
            {room.lastResolution.revealedCoverNote}
          </span>
          {room.lastResolution.txHash && (
            <a
              href={`https://sepolia.etherscan.io/tx/${room.lastResolution.txHash}`}
              target="_blank"
              rel="noreferrer"
              className="font-mono-code text-emerald-300 underline"
            >
              Sepolia Tx: {room.lastResolution.txHash.slice(0, 10)}...
            </a>
          )}
        </div>
      )}
    </div>
  );
};
