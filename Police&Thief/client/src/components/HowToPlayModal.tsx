import React from "react";
import { X, Crosshair, Shield, Lock, Sparkles, Keyboard, Smartphone } from "lucide-react";

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-[#131b2b] p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-slate-300 hover:bg-white/20 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-arcade text-2xl font-bold tracking-wide text-amber-300">
          HOW TO PLAY — POLICE &amp; THIEF
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          Outsmart your opponent on the African urban road using confidential moves and tactical cover.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-4">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-blue-300">
              <Shield className="h-4 w-4" /> 1. PICK YOUR COVER
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Move behind one of 3 street barricades: <strong>Left (Concrete Block)</strong>,{" "}
              <strong>Center (Sandbag Wall)</strong>, or <strong>Right (Road Barrier)</strong>.
              Your cover lane stays hidden while both players choose!
            </p>
          </div>

          <div className="rounded-2xl border border-orange-500/25 bg-orange-500/10 p-4">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-orange-300">
              <Crosshair className="h-4 w-4" /> 2. AIM &amp; FIRE
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Target one of the opponent&apos;s 3 barricades and hit <strong>FIRE!</strong> If your shot
              matches their chosen cover lane, your camera zooms in for a direct paint-tag hit (-1 Heart).
              First to eliminate all 3 opponent hearts wins!
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-emerald-300">
              <Lock className="h-4 w-4" /> 3. ZAMA FHEVM PRIVACY
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              In Confidential FHEVM mode, both your <strong>cover move</strong> and <strong>aim target</strong>{" "}
              are encrypted as <code className="text-emerald-200">euint8</code> ciphertexts before hitting
              Sepolia. Missed shots <strong>never reveal</strong> where your opponent hid!
            </p>
          </div>

          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4">
            <div className="flex items-center gap-2 font-arcade text-sm font-bold text-amber-300">
              <Sparkles className="h-4 w-4" /> 4. ONCHAIN SHIELD LANE
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Every round, verifiable randomness picks a secret reinforced barricade lane. Taking cover
              there absorbs one incoming direct hit!
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4">
          <div className="mb-2 flex items-center gap-4 text-xs font-bold uppercase tracking-wider text-slate-300">
            <span className="flex items-center gap-1.5">
              <Keyboard className="h-4 w-4 text-amber-400" /> Desktop Controls
            </span>
            <span className="flex items-center gap-1.5">
              <Smartphone className="h-4 w-4 text-blue-400" /> Touch Controls
            </span>
          </div>
          <ul className="grid gap-1.5 text-xs text-slate-300 sm:grid-cols-2">
            <li>• <strong>Move Cover</strong>: <kbd className="rounded bg-white/10 px-1.5 py-0.5">A</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5">D</kbd> or Arrow keys or tap barricade arrows</li>
            <li>• <strong>Aim Target</strong>: <kbd className="rounded bg-white/10 px-1.5 py-0.5">1</kbd> <kbd className="rounded bg-white/10 px-1.5 py-0.5">2</kbd> <kbd className="rounded bg-white/10 px-1.5 py-0.5">3</kbd> or click/tap enemy crosshairs</li>
            <li>• <strong>Fire!</strong>: <kbd className="rounded bg-white/10 px-1.5 py-0.5">Space</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5">Enter</kbd> or tap the Fire button</li>
            <li>• <strong>Reload Cooldown</strong>: 1-turn tactical pacing, 100% simultaneous resolution</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
