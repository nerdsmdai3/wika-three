"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Vapi from "@vapi-ai/web";
import { createVapiClient, getVapiConfig } from "@/lib/vapi";

export type CallStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "ended"
  | "error";

export function useVapiCall() {
  const vapiRef = useRef<Vapi | null>(null);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const getClient = useCallback((): Vapi => {
    if (!vapiRef.current) {
      const vapi = createVapiClient();
      vapi.on("call-start", () => setStatus("listening"));
      vapi.on("speech-start", () => setStatus("speaking"));
      vapi.on("speech-end", () => setStatus("listening"));
      vapi.on("call-end", () => {
        setStatus("ended");
        setVolume(0);
      });
      vapi.on("volume-level", (level: number) => setVolume(level));
      vapi.on("error", (e: unknown) => {
        setErrorMessage(
          e instanceof Error ? e.message : JSON.stringify(e ?? "Unknown error")
        );
        setStatus("error");
      });
      vapiRef.current = vapi;
    }
    return vapiRef.current;
  }, []);

  const start = useCallback(async () => {
    setErrorMessage(null);
    setStatus("connecting");
    try {
      await getClient().start(getVapiConfig().assistantId);
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : "Could not start call");
      setStatus("error");
    }
  }, [getClient]);

  const stop = useCallback(() => {
    vapiRef.current?.stop();
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      vapiRef.current?.setMuted(next);
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      vapiRef.current?.stop();
      vapiRef.current?.removeAllListeners();
    };
  }, []);

  return { status, muted, volume, errorMessage, start, stop, toggleMute };
}
