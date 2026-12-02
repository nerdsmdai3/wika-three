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

export function useVapiCall() {
  const vapiRef = useRef<Vapi | null>(null);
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
      const vapi = createVapiClient();
      vapiRef.current = vapi;
      vapi.on("call-start", () => {
        if (!cancelledRef.current) setStatus("listening");
      });
      vapi.on("speech-start", () => {
        if (!cancelledRef.current) setStatus("speaking");
      });
      vapi.on("speech-end", () => {
        if (!cancelledRef.current) setStatus("listening");
      });
      vapi.on("call-end", () => {
        releaseMic();
        if (cancelledRef.current) return;
        setStatus("ended");
        setVolume(0);
      });
      vapi.on("volume-level", (level: number) => {
        if (!cancelledRef.current) setVolume(level);
      });
      vapi.on("error", (e: unknown) => {
        releaseMic();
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
    [disposeClient, releaseMic]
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
  }, [releaseMic]);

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
    };
  }, [disposeClient, releaseMic]);

  return { status, practicing, muted, volume, errorMessage, start, stop, toggleMute };
}
