"use client";

import { useEffect, useState } from "react";
import type { CallStatus } from "@/hooks/useVapiCall";

type Props = {
  status: CallStatus;
  statusText: Record<Exclude<CallStatus, "idle">, string> & { listeningIntro: string };
  practicing: boolean;
  muted: boolean;
  volume: number;
  errorMessage: string | null;
  onToggleMute: () => void;
  onEnd: () => void;
  onRestart: () => void;
  onBackHome: () => void;
  onSwitch: () => void;
};

export default function CallScreen({
  status,
  statusText,
  practicing,
  muted,
  volume,
  errorMessage,
  onToggleMute,
  onEnd,
  onRestart,
  onBackHome,
  onSwitch,
}: Props) {
  const active = status === "listening" || status === "speaking";
  const orbScale = 1 + Math.min(volume, 1) * 0.35;

  // Before the scenario starts, the caption stays neutral (in the user's own
  // language). Only during practice does it tell them to speak the target.
  const caption =
    status === "idle"
      ? ""
      : status === "listening" && !practicing
        ? statusText.listeningIntro
        : statusText[status];

  // iOS Ring/Silent switch mutes web audio while the call runs fine. If Wika
  // is "speaking" but no audio level flows for 5s, nudge the user.
  const [audioHint, setAudioHint] = useState(false);
  useEffect(() => {
    if (status !== "speaking" || volume > 0.01) return;
    const t = setTimeout(() => setAudioHint(true), 5000);
    return () => clearTimeout(t);
  }, [status, volume]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-between bg-slate-950 px-6 py-12 text-white">
      <h1 className="text-2xl font-semibold tracking-wide">Wika</h1>

      <div className="flex flex-col items-center gap-6">
        <div className="relative flex h-40 w-40 items-center justify-center">
          {status === "connecting" && (
            <>
              <span
                aria-hidden
                className="orb-ripple absolute inset-0 rounded-full border-2 border-sky-300/70"
              />
              <span
                aria-hidden
                className="orb-ripple absolute inset-0 rounded-full border-2 border-violet-300/70"
                style={{ animationDelay: "0.6s" }}
              />
              <span
                aria-hidden
                className="orb-ripple absolute inset-0 rounded-full border-2 border-sky-300/70"
                style={{ animationDelay: "1.2s" }}
              />
            </>
          )}
          <div
            aria-hidden
            className={`relative h-40 w-40 overflow-hidden rounded-full bg-gradient-to-br from-sky-400 to-violet-500 transition-transform duration-100 ${
              status === "connecting" ? "orb-connecting" : ""
            } ${status === "speaking" ? "orb-glow" : ""}`}
            style={{ transform: active ? `scale(${orbScale})` : undefined }}
          >
            {status === "connecting" && (
              <span
                aria-hidden
                className="orb-spin absolute inset-0"
                style={{
                  background:
                    "conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.4) 60deg, transparent 130deg)",
                }}
              />
            )}
          </div>
        </div>
        <p role="status" className="min-h-6 text-center text-lg text-slate-300">
          {caption}
        </p>
        {audioHint && active && (
          <p className="max-w-xs text-center text-xs text-slate-500">
            🔇 No sound? Check your phone&apos;s Ring/Silent switch and volume.
          </p>
        )}
        {status === "error" && errorMessage && (
          <p className="max-w-xs text-center text-sm text-rose-400">
            {errorMessage.toLowerCase().includes("permission")
              ? "Please allow microphone access — Wika needs the mic to talk with you."
              : errorMessage}
          </p>
        )}
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        {active || status === "connecting" ? (
          <>
            <button
              onClick={onToggleMute}
              className="rounded-full bg-slate-800 py-4 text-lg font-medium active:bg-slate-700"
            >
              {muted ? "Unmute 🔇" : "Mute 🎤"}
            </button>
            <button
              onClick={onEnd}
              className="rounded-full bg-rose-600 py-4 text-lg font-semibold active:bg-rose-700"
            >
              End Practice
            </button>
            <button
              onClick={onSwitch}
              className="rounded-full py-2 text-sm font-medium text-slate-400 active:text-slate-200"
            >
              🌐 Switch language
            </button>
          </>
        ) : (
          <>
            <button
              onClick={onRestart}
              className="rounded-full bg-sky-500 py-4 text-lg font-semibold active:bg-sky-600"
            >
              {status === "error" ? "Try Again" : "Talk Again"}
            </button>
            <button
              onClick={onBackHome}
              className="rounded-full bg-slate-800 py-4 text-lg font-medium active:bg-slate-700"
            >
              Back to Home
            </button>
          </>
        )}
      </div>
    </main>
  );
}
