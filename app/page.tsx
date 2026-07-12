"use client";

import { useState } from "react";
import CallScreen from "@/components/CallScreen";
import { useVapiCall } from "@/hooks/useVapiCall";

export default function Home() {
  const [view, setView] = useState<"home" | "call">("home");
  const call = useVapiCall();

  const begin = () => {
    setView("call");
    void call.start();
  };

  if (view === "call") {
    return (
      <CallScreen
        status={call.status}
        muted={call.muted}
        volume={call.volume}
        errorMessage={call.errorMessage}
        onToggleMute={call.toggleMute}
        onEnd={call.stop}
        onRestart={() => void call.start()}
        onBackHome={() => setView("home")}
      />
    );
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-slate-950 px-6 text-white">
      <div className="text-center">
        <h1 className="bg-gradient-to-r from-sky-400 to-violet-400 bg-clip-text text-6xl font-bold text-transparent">
          Wika
        </h1>
        <p className="mt-4 text-lg text-slate-300">
          Practice English, kausapin si Wika.
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Your friendly AI English conversation partner
        </p>
      </div>
      <button
        onClick={begin}
        className="w-full max-w-xs rounded-full bg-sky-500 py-5 text-xl font-semibold shadow-lg shadow-sky-500/30 active:bg-sky-600"
      >
        Magsimula · Start
      </button>
      <p className="text-xs text-slate-600">
        Free practice · Kailangan ng mic access
      </p>
    </main>
  );
}
