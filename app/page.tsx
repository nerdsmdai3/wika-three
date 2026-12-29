"use client";

import { useEffect, useState } from "react";
import CallScreen from "@/components/CallScreen";
import Wizard, { type Selection } from "@/components/Wizard";
import { useVapiCall } from "@/hooks/useVapiCall";
import { buildAssistant } from "@/lib/buildAssistant";
import { getLanguage, statusTextFor, startLabelFor, LANGUAGES } from "@/lib/languages";

const STORAGE_KEY = "wika.selection";
const EMAIL_KEY = "wika.email";

function loadEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

function loadSelection(): Selection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Selection;
    if (!LANGUAGES[s.native] || !LANGUAGES[s.target]) return null;
    return s;
  } catch {
    return null;
  }
}

export default function Home() {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [email, setEmail] = useState("");
  const [view, setView] = useState<"loading" | "wizard" | "switch" | "start" | "call">(
    "loading"
  );
  const call = useVapiCall();

  useEffect(() => {
    setEmail(loadEmail());
    const saved = loadSelection();
    if (saved) {
      setSelection(saved);
      setView("start");
    } else {
      setView("wizard");
    }
  }, []);

  const saveEmail = (value: string) => {
    setEmail(value);
    try {
      localStorage.setItem(EMAIL_KEY, value);
    } catch {
      // storage unavailable — field still works for this session
    }
  };

  const completeWizard = (s: Selection) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    setSelection(s);
    setView("start");
  };

  const begin = (s: Selection | null = selection) => {
    if (!s) return;
    setView("call");
    void call.start(buildAssistant(s.native, s.target, s.level, email.trim() || undefined));
  };

  // Mid-call switch: hang up, re-pick the pair (level kept), reconnect.
  const startSwitch = () => {
    call.stop();
    setView("switch");
  };

  const completeSwitch = (s: Selection) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    setSelection(s);
    begin(s);
  };

  if (view === "loading") {
    return <main className="min-h-dvh bg-slate-950" />;
  }

  if (view === "wizard") {
    return <Wizard onDone={completeWizard} />;
  }

  if (view === "switch" && selection) {
    return <Wizard onDone={completeSwitch} fixedLevel={selection.level} />;
  }

  if (view === "call" && selection) {
    return (
      <CallScreen
        status={call.status}
        practicing={call.practicing}
        muted={call.muted}
        volume={call.volume}
        errorMessage={call.errorMessage}
        statusText={statusTextFor(selection.native, selection.target)}
        onToggleMute={call.toggleMute}
        onEnd={call.stop}
        onRestart={() => begin()}
        onBackHome={() => setView("start")}
        onSwitch={startSwitch}
      />
    );
  }

  const native = selection ? getLanguage(selection.native) : null;
  const target = selection ? getLanguage(selection.target) : null;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-slate-950 px-6 text-white">
      <div className="flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" className="mb-4 h-20 w-20" />
        <h1 className="bg-gradient-to-r from-sky-400 to-violet-400 bg-clip-text text-6xl font-bold text-transparent">
          Wika
        </h1>
        <p className="mt-4 text-lg text-slate-300">Your AI language practice partner</p>
        <p className="mt-2 text-sm text-slate-500">
          Real conversations · Gentle coaching · In your language
        </p>
      </div>
      {native && target && selection && (
        <button
          onClick={() => setView("switch")}
          className="rounded-full bg-slate-800 px-5 py-2 text-sm text-slate-300 active:bg-slate-700"
        >
          {native.flag} {native.nativeName} → {target.flag} {target.englishName} ·{" "}
          <span className="capitalize">{selection.level}</span> ✎
        </button>
      )}
      <div className="flex w-full max-w-xs flex-col gap-1">
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Email (optional)"
          value={email}
          onChange={(e) => saveEmail(e.target.value)}
          className="w-full rounded-full bg-slate-800 px-5 py-3 text-base text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-sky-500/50"
        />
        <span className="px-3 text-xs text-slate-500">
          Optional — we&apos;ll email you follow-up tips and a summary of your session
        </span>
      </div>
      <button
        onClick={() => begin()}
        className="w-full max-w-xs rounded-full bg-sky-500 py-5 text-xl font-semibold shadow-lg shadow-sky-500/30 active:bg-sky-600"
      >
        {selection ? startLabelFor(selection.native, selection.target) : "Start"}
      </button>
      <button className="text-sm text-slate-500 underline" onClick={() => setView("wizard")}>
        Change languages or level
      </button>
    </main>
  );
}
