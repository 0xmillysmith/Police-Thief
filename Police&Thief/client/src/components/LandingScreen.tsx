import React from "react";
import { Play, Wallet, Lock, Users, ShieldCheck, HelpCircle, Sparkles } from "lucide-react";
import { WalletState } from "../types/game";
import { soundEngine } from "../audio/soundEngine";

interface LandingScreenProps {
  wallet: WalletState;
  onPlayNow: () => void;
  onConnectWallet: () => void;
  onOpenHowToPlay: () => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  wallet,
  onPlayNow,
  onConnectWallet,
  onOpenHowToPlay,
}) => {
  return (
    <div className="relative overflow-hidden">
      {/* African Urban Road Hero Backdrop */}
      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-6 sm:pt-10">
        <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-[#121928] shadow-2xl">
          <img
            src="/assets/arena-bg.jpg"
            alt="African urban neighbourhood road arena"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0b101b]/65 via-[#0f1728]/70 to-[#0e1420]/95" />

          <div className="relative z-10 grid items-center gap-8 px-6 py-10 sm:px-10 lg:grid-cols-12 lg:py-14">
            {/* Left Character: Officer Kofi */}
            <div className="hidden lg:col-span-3 lg:flex lg:flex-col lg:items-center">
              <img
                src="/assets/police-hero.png"
                alt="Officer Kofi — Police"
                className="animate-float-slow h-72 w-auto object-contain drop-shadow-[0_18px_28px_rgba(37,99,235,0.45)]"
              />
              <span className="mt-2 rounded-full border border-blue-400/40 bg-blue-500/20 px-3 py-1 font-arcade text-xs font-bold tracking-wider text-blue-200">
                OFFICER KOFI · POLICE
              </span>
            </div>

            {/* Center Hero CTA */}
            <div className="text-center lg:col-span-6">
              <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
                <Lock className="h-3.5 w-3.5" />
                Zama Season 5 · Confidential Gaming
              </div>

              <img
                src="/assets/logo.png"
                alt="POLICE & THIEF"
                className="mx-auto w-full max-w-md object-contain drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
              />

              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Duck behind concrete roadblocks, read your rival&apos;s mind, and fire simultaneously on a
                sunlit African city street — powered by{" "}
                <span className="font-semibold text-amber-300">Zama FHEVM encrypted combat</span>.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
                <button
                  onClick={() => {
                    soundEngine.playMatchStart();
                    soundEngine.startBgm();
                    onPlayNow();
                  }}
                  className="arcade-btn flex items-center gap-2.5 rounded-2xl border-b-4 border-amber-600 bg-gradient-to-r from-amber-400 via-orange-400 to-orange-500 px-8 py-4 font-arcade text-lg font-bold uppercase tracking-wider text-slate-950 shadow-xl shadow-orange-950/50"
                >
                  <Play className="h-5 w-5 fill-slate-950" />
                  Play Now
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onConnectWallet();
                  }}
                  className="arcade-btn flex items-center gap-2 rounded-2xl border border-blue-400/40 bg-blue-600/25 px-5 py-4 text-sm font-bold text-blue-100 hover:bg-blue-600/35"
                >
                  <Wallet className="h-4 w-4 text-blue-300" />
                  {wallet.address ? "Wallet Ready" : "Connect Wallet"}
                </button>

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenHowToPlay();
                  }}
                  className="arcade-btn flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 text-sm font-bold text-white hover:bg-white/15"
                >
                  <HelpCircle className="h-4 w-4 text-amber-300" />
                  How to Play
                </button>
              </div>

              {/* Mobile character preview */}
              <div className="mt-8 grid grid-cols-2 gap-4 lg:hidden">
                <div className="flex flex-col items-center rounded-2xl border border-blue-500/25 bg-blue-950/30 p-3">
                  <img
                    src="/assets/police-hero.png"
                    alt="Police"
                    className="h-36 w-auto object-contain"
                  />
                  <span className="mt-1 font-arcade text-xs font-bold text-blue-300">POLICE</span>
                </div>
                <div className="flex flex-col items-center rounded-2xl border border-orange-500/25 bg-orange-950/30 p-3">
                  <img
                    src="/assets/thief-hero.png"
                    alt="Thief"
                    className="h-36 w-auto object-contain"
                  />
                  <span className="mt-1 font-arcade text-xs font-bold text-orange-300">THIEF</span>
                </div>
              </div>
            </div>

            {/* Right Character: Sly Tunde */}
            <div className="hidden lg:col-span-3 lg:flex lg:flex-col lg:items-center">
              <img
                src="/assets/thief-hero.png"
                alt="Sly Tunde — Thief"
                className="animate-float-slow h-72 w-auto object-contain drop-shadow-[0_18px_28px_rgba(234,88,12,0.45)]"
                style={{ animationDelay: "0.7s" }}
              />
              <span className="mt-2 rounded-full border border-orange-400/40 bg-orange-500/20 px-3 py-1 font-arcade text-xs font-bold tracking-wider text-orange-200">
                SLY TUNDE · THIEF
              </span>
            </div>
          </div>
        </div>

        {/* Key Feature Pillars */}
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#151e2e] p-5">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-emerald-300">
              <Lock className="h-4 w-4" /> ENCRYPTED COVER &amp; AIM
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Your movement lane and target crosshair are encrypted with Zama FHEVM (<code className="text-emerald-200">euint8</code>).
              Opponents cannot spy on mempool calldata or read your hiding spot after a miss.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#151e2e] p-5">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-amber-300">
              <Users className="h-4 w-4" /> REAL-TIME 2P MULTIPLAYER
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Create a 6-character room code, invite a friend across desktop or mobile, pick Police or
              Thief, and resolve simultaneous rounds in real time with reconnect support.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#151e2e] p-5">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-blue-300">
              <ShieldCheck className="h-4 w-4" /> ONCHAIN VERIFIABLE FAIRNESS
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Every round uses verifiable randomness (<code className="text-blue-200">FHE.randEuint8</code>)
              for reinforced shield cover and <code className="text-blue-200">FHE.checkSignatures</code>{" "}
              for KMS-attested outcome resolution on Sepolia.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          Balanced 3-Heart Tactical Arcade · Mouse, Keyboard &amp; Touch Ready · African Urban Road Arena
        </div>
      </div>
    </div>
  );
};
