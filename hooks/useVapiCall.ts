"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Vapi from "@vapi-ai/web";
import { createVapiClient } from "@/lib/vapi";
import type { TransientAssistant } from "@/lib/buildAssistant";

export type CallStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "ended"
  | "error";

// Every iPad/iPhone browser runs on Safari's WebKit engine, but Daily (used by
// Vapi) decides support by parsing the user agent and rejects some of them —
// e.g. Chrome/Brave on iOS, whose UA has no "Version/NN" token, so the check
// reads them as an ancient Safari and throws "WebRTC not supported or
// suppressed". When the engine clearly has what a call needs, present a standard
// Safari user agent so the library's check passes.
const SAFARI_IPAD_UA =
  "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

function normalizeAppleWebKitUserAgent() {
  if (typeof navigator === "undefined") return;
  const ua = navigator.userAgent;
  const apple =
    /iPad|iPhone|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const nonSafari =
    /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|DuckDuckGo|Brave/.test(ua) ||
    !/Version\/\d+/.test(ua);
  if (!apple || !nonSafari || /Chrome\//.test(ua)) return;
  if (
    typeof RTCPeerConnection === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  )
    return;
  try {
    Object.defineProperty(navigator, "userAgent", {
      get: () => SAFARI_IPAD_UA,
      configurable: true,
    });
  } catch {
    // read-only in this browser; nothing else to do
  }
}

// A short, gentle beep cueing the learner that it's their turn to speak. Played
// when Wika finishes talking (speech-end), lining up with the "Listening"
// caption. Uses the Web Audio API so there's no audio file to load.
async function playTurnBeep(ctx: AudioContext) {
  try {
    // iOS suspends the audio context mid-call when the WebRTC call takes over
    // the audio session, which silently killed later beeps. Resume on demand
    // before every beep so it keeps firing for the whole conversation.
    if (ctx.state !== "running") {
      await ctx.resume();
    }
    if (ctx.state !== "running") return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.45, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // audio unavailable — the visual "Listening" cue still shows
  }
}

export function useVapiCall() {
  const vapiRef = useRef<Vapi | null>(null);
  // Web Audio context for the turn-cue beep, created within the user's tap.
  const audioCtxRef = useRef<AudioContext | null>(null);
  // Pending turn-cue beep. speech-end fires after any ~1s dip in Wika's audio —
  // including pauses BETWEEN her sentences — so we don't beep immediately. We
  // arm a short timer and cancel it if she resumes (speech-start), so the beep
  // only lands when the turn is really over, never mid-sentence or repeatedly.
  const beepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The mic stream acquired during preflight. On iOS Safari, acquiring the mic
  // and immediately stopping it before Vapi re-acquires leaves Vapi with a
  // silent track ("Assistant Did Not Receive Customer Audio"). So we keep this
  // stream alive across the start and release it only when the call ends.
  const micStreamRef = useRef<MediaStream | null>(null);
  // Set when the user hangs up; suppresses late events from an aborted start.
  const cancelledRef = useRef(false);
  // Set when the Vapi "error" event delivered a real message, so the generic
  // null-result fallback below doesn't clobber it.
  const errorShownRef = useRef(false);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // True once the agent has left the intro and entered the role-play scenario.
  const [practicing, setPracticing] = useState(false);

  const releaseMic = useCallback(() => {
    const stream = micStreamRef.current;
    if (!stream) return;
    micStreamRef.current = null;
    try {
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      // already stopped — fine
    }
  }, []);

  const clearBeep = useCallback(() => {
    if (beepTimerRef.current) {
      clearTimeout(beepTimerRef.current);
      beepTimerRef.current = null;
    }
  }, []);

  const disposeClient = useCallback(() => {
    const vapi = vapiRef.current;
    if (!vapi) return;
    vapiRef.current = null;
    try {
      vapi.stop();
    } catch {
      // already dead — fine
    }
    try {
      vapi.removeAllListeners();
    } catch {
      // fine
    }
  }, []);

  const start = useCallback(
    async (assistant: TransientAssistant) => {
      cancelledRef.current = false;
      errorShownRef.current = false;
      setErrorMessage(null);
      setMuted(false);
      setPracticing(false);
      setStatus("connecting");

      // Prepare the turn-cue beep inside the user's tap gesture, so iOS allows
      // the audio context to play later when it's the learner's turn.
      try {
        type ACtor = typeof AudioContext;
        const Ctor: ACtor | undefined =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: ACtor }).webkitAudioContext;
        if (Ctor) {
          audioCtxRef.current ??= new Ctor();
          if (audioCtxRef.current.state === "suspended") {
            void audioCtxRef.current.resume();
          }
        }
      } catch {
        // no Web Audio — skip the beep; the visual cue still shows
      }

      // Mic preflight: a denied permission otherwise surfaces as a join that
      // instantly drops ("Practice complete" after 1 second on Chrome iOS).
      // IMPORTANT: keep this stream alive — do NOT stop its tracks here. On iOS
      // Safari, releasing the mic and letting Vapi re-acquire it yields a silent
      // track and the call ends with "Assistant Did Not Receive Customer Audio".
      // We release it in releaseMic() once the call actually ends.
      releaseMic();
      try {
        micStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
      } catch {
        setErrorMessage(
          "Microphone permission needed — please allow mic access and try again."
        );
        setStatus("error");
        return;
      }
      if (cancelledRef.current) {
        releaseMic();
        return;
      }

      // Fresh client per call: a client whose previous start() crashed midway
      // is permanently wedged (SDK keeps started=true and silently refuses).
      disposeClient();
      // Make Daily's user-agent-based support check accept iOS Chrome/Brave.
      normalizeAppleWebKitUserAgent();
      const vapi = createVapiClient();
      vapiRef.current = vapi;
      vapi.on("call-start", () => {
        if (!cancelledRef.current) setStatus("listening");
      });
      vapi.on("speech-start", () => {
        // Wika (re)started talking — this may be her resuming after a between-
        // sentence pause, so cancel any beep we armed at the last speech-end.
        clearBeep();
        if (!cancelledRef.current) setStatus("speaking");
      });
      vapi.on("speech-end", () => {
        if (cancelledRef.current) return;
        setStatus("listening");
        // Arm the turn-cue beep, but only let it fire if Wika stays quiet — a
        // speech-start within this window cancels it (it was just a pause).
        clearBeep();
        beepTimerRef.current = setTimeout(() => {
          beepTimerRef.current = null;
          if (cancelledRef.current) return;
          const ctx = audioCtxRef.current;
          if (ctx) void playTurnBeep(ctx);
        }, 800);
      });
      vapi.on("call-end", () => {
        releaseMic();
        clearBeep();
        if (cancelledRef.current) return;
        setStatus("ended");
        setVolume(0);
      });
      vapi.on("volume-level", (level: number) => {
        if (!cancelledRef.current) setVolume(level);
      });
      vapi.on("error", (e: unknown) => {
        releaseMic();
        clearBeep();
        if (cancelledRef.current) return;
        errorShownRef.current = true;
        setErrorMessage(
          e instanceof Error ? e.message : JSON.stringify(e ?? "Unknown error")
        );
        setStatus("error");
      });

      try {
        const result = await vapi.start(assistant as never);
        if (cancelledRef.current) {
          disposeClient();
          releaseMic();
          return;
        }
        if (result === null && !errorShownRef.current) {
          // Only show the generic message if the "error" event didn't already
          // surface the real reason from Vapi.
          setErrorMessage("Could not start the session — please try again.");
          setStatus("error");
          releaseMic();
        }
      } catch (e) {
        releaseMic();
        if (cancelledRef.current) return;
        setErrorMessage(e instanceof Error ? e.message : "Could not start call");
        setStatus("error");
      }
    },
    [disposeClient, releaseMic, clearBeep]
  );

  const stop = useCallback(() => {
    // End the UI immediately — never leave the button waiting on an event
    // that an aborted start will never deliver.
    cancelledRef.current = true;
    setStatus("ended");
    setVolume(0);
    try {
      vapiRef.current?.stop();
    } catch {
      // already dead — fine
    }
    releaseMic();
    clearBeep();
  }, [releaseMic, clearBeep]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      try {
        vapiRef.current?.setMuted(next);
      } catch {
        // no active call — state flip alone is fine
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      disposeClient();
      releaseMic();
      clearBeep();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx) {
        try {
          void ctx.close();
        } catch {
          // already closed — fine
        }
      }
    };
  }, [disposeClient, releaseMic, clearBeep]);

  return { status, practicing, muted, volume, errorMessage, start, stop, toggleMute };
}
