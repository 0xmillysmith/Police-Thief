import React, { useState } from "react";
import { Shield, Volume2, VolumeX, Wallet, HelpCircle, ChevronDown } from "lucide-react";
import { WalletState } from "../types/game";
import { soundEngine } from "../audio/soundEngine";

interface NavbarProps {
  wallet: WalletState;
  onConnectWallet: () => void;
  onSwitchSepolia: () => void;
  onOpenHowToPlay: () => void;
  onGoHome: () => void;
  inGame: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  wallet,
  onConnectWallet,
  onSwitchSepolia,
  onOpenHowToPlay,
  onGoHome,
  inGame,
}) => {
  const [muted, setMuted] = useState(soundEngine.isMuted());
  const [showAudio, setShowAudio] = useState(false);
  const [bgmVol, setBgmVol] = useState(soundEngine.getBgmVolume());
  const [sfxVol, setSfxVol] = useState(soundEngine.getSfxVolume());

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.playClick();
      soundEngine.startBgm();
    }
  };

  const shortAddr = wallet.address
    ? `${wallet.address.slice(0, 6)}...${wallet.address.slice(-4)}`
    : null;
  const wrongNetwork = wallet.address && wallet.chainId !== 11155111;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b101b]/92 backdrop-blur-md">
      <div className="h-[2px] w-full bg-gradient-to-r from-blue-500/70 via-amber-400/80 to-orange-500/70" />
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
        <button
          onClick={() => {
            soundEngine.playClick();
            onGoHome();
          }}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90"
        >
          <img
            src="/assets/logo.png"
            alt="POLICE & THIEF"
            className="h-9 w-auto object-contain drop-shadow"
          />
          {!inGame && (
            <span className="hidden rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono-code text-[11px] font-semibold tracking-wider text-amber-300 sm:inline-flex">
              ZAMA FHEVM
            </span>
          )}
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              onOpenHowToPlay();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <HelpCircle className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">How to Play</span>
          </button>

          {/* Audio dropdown */}
          <div className="relative">
            <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
              <button
                onClick={toggleMute}
                aria-label={muted ? "Unmute audio" : "Mute audio"}
                className="px-2.5 py-1.5 text-slate-200 transition hover:bg-white/10"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                )}
              </button>
              <button
                onClick={() => setShowAudio((v) => !v)}
                aria-label="Audio settings"
                className="border-l border-white/10 px-1.5 py-1.5 text-slate-300 hover:bg-white/10"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {showAudio && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-white/15 bg-[#161f30] p-3.5 shadow-2xl">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-200">
                  <span>Audio Settings</span>
                  <button
                    onClick={() => setShowAudio(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>
                <label className="mb-2 block text-[11px] text-slate-300">
                  Music ({Math.round(bgmVol * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={bgmVol}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBgmVol(v);
                      soundEngine.setBgmVolume(v);
                    }}
                    className="mt-1 w-full accent-amber-400"
                  />
                </label>
                <label className="block text-[11px] text-slate-300">
                  SFX ({Math.round(sfxVol * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={sfxVol}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setSfxVol(v);
                      soundEngine.setSfxVolume(v);
                      soundEngine.playClick();
                    }}
                    className="mt-1 w-full accent-blue-500"
                  />
                </label>
              </div>
            )}
          </div>

          {wrongNetwork ? (
            <button
              onClick={onSwitchSepolia}
              className="arcade-btn flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300"
            >
              <Shield className="h-3.5 w-3.5" />
              Switch to Sepolia
            </button>
          ) : (
            <button
              onClick={() => {
                soundEngine.playClick();
                onConnectWallet();
              }}
              disabled={wallet.connecting}
              className="arcade-btn flex items-center gap-2 rounded-xl border border-blue-400/40 bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg shadow-blue-950/50 disabled:opacity-60"
            >
              <Wallet className="h-3.5 w-3.5" />
              {wallet.connecting
                ? "Connecting..."
                : shortAddr
                  ? `${shortAddr}${wallet.fheReady ? " · FHE" : ""}`
                  : "Connect Wallet"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
