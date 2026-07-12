"use client";

import { useState } from "react";
import {
  LANGUAGES,
  practiceOptionsFor,
  type LanguageCode,
  type Level,
} from "@/lib/languages";

export type Selection = {
  native: LanguageCode;
  target: LanguageCode;
  level: Level;
};

const LEVELS: { value: Level; label: string; blurb: string }[] = [
  { value: "beginner", label: "Beginner", blurb: "I know a few words and phrases" },
  { value: "intermediate", label: "Intermediate", blurb: "I can hold simple conversations" },
  { value: "advanced", label: "Advanced", blurb: "I want polish and natural fluency" },
];

const card =
  "w-full max-w-xs rounded-2xl bg-slate-800 px-6 py-4 text-left text-lg font-medium active:bg-slate-700";

export default function Wizard({ onDone }: { onDone: (s: Selection) => void }) {
  const [native, setNative] = useState<LanguageCode | null>(null);
  const [target, setTarget] = useState<LanguageCode | null>(null);

  const step = native === null ? 1 : target === null ? 2 : 3;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-slate-950 px-6 text-white">
      <p className="text-sm text-slate-500">Step {step} of 3</p>

      {step === 1 && (
        <>
          <h1 className="text-2xl font-semibold">I speak…</h1>
          <div className="flex w-full flex-col items-center gap-3">
            {Object.values(LANGUAGES).map((l) => (
              <button key={l.code} className={card} onClick={() => setNative(l.code)}>
                {l.flag} {l.nativeName}
                {l.nativeName !== l.englishName && (
                  <span className="ml-2 text-sm text-slate-400">{l.englishName}</span>
                )}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && native && (
        <>
          <h1 className="text-2xl font-semibold">I want to practice…</h1>
          <div className="flex w-full flex-col items-center gap-3">
            {practiceOptionsFor(native).map((l) => (
              <button key={l.code} className={card} onClick={() => setTarget(l.code)}>
                {l.flag} {l.englishName}
                {l.nativeName !== l.englishName && (
                  <span className="ml-2 text-sm text-slate-400">{l.nativeName}</span>
                )}
              </button>
            ))}
          </div>
          <button className="text-sm text-slate-500" onClick={() => setNative(null)}>
            ← Back
          </button>
        </>
      )}

      {step === 3 && native && target && (
        <>
          <h1 className="text-2xl font-semibold">My level is…</h1>
          <div className="flex w-full flex-col items-center gap-3">
            {LEVELS.map((lv) => (
              <button
                key={lv.value}
                className={card}
                onClick={() => onDone({ native, target, level: lv.value })}
              >
                {lv.label}
                <span className="block text-sm font-normal text-slate-400">{lv.blurb}</span>
              </button>
            ))}
          </div>
          <button className="text-sm text-slate-500" onClick={() => setTarget(null)}>
            ← Back
          </button>
        </>
      )}
    </main>
  );
}
