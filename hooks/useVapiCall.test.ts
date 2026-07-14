import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock the Vapi SDK with a minimal event emitter
const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
const mockVapi = {
  on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
    (handlers[event] ??= []).push(cb);
  }),
  start: vi.fn().mockResolvedValue({ id: "call_1" }),
  stop: vi.fn(),
  setMuted: vi.fn(),
  removeAllListeners: vi.fn(),
};
function emit(event: string, ...args: unknown[]) {
  (handlers[event] ?? []).forEach((cb) => cb(...args));
}

vi.mock("@/lib/vapi", () => ({
  createVapiClient: vi.fn(() => mockVapi),
  getVapiConfig: () => ({ publicKey: "pk" }),
}));

import { useVapiCall } from "./useVapiCall";
import { createVapiClient } from "@/lib/vapi";

const ASSISTANT = { name: "Wika tl-en", firstMessage: "Kumusta" } as never;

const grantMic = () =>
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }),
    },
  });

const denyMic = () =>
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockRejectedValue(new DOMException("Permission denied", "NotAllowedError")),
    },
  });

beforeEach(() => {
  for (const k of Object.keys(handlers)) delete handlers[k];
  vi.clearAllMocks();
  mockVapi.start.mockResolvedValue({ id: "call_1" });
  grantMic();
});

describe("useVapiCall", () => {
  it("starts idle", () => {
    const { result } = renderHook(() => useVapiCall());
    expect(result.current.status).toBe("idle");
    expect(result.current.muted).toBe(false);
  });

  it("goes to connecting on start and passes the assistant config to vapi", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    expect(result.current.status).toBe("connecting");
    expect(mockVapi.start).toHaveBeenCalledWith(ASSISTANT);
  });

  it("call-start moves to listening", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    expect(result.current.status).toBe("listening");
  });

  it("speech-start/speech-end toggle speaking and listening", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => emit("speech-start"));
    expect(result.current.status).toBe("speaking");
    act(() => emit("speech-end"));
    expect(result.current.status).toBe("listening");
  });

  it("tracks volume level", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => emit("volume-level", 0.42));
    expect(result.current.volume).toBeCloseTo(0.42);
  });

  it("call-end moves to ended", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => emit("call-end"));
    expect(result.current.status).toBe("ended");
  });

  it("stop() calls vapi.stop() and ends the UI immediately", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => result.current.stop());
    expect(mockVapi.stop).toHaveBeenCalled();
    expect(result.current.status).toBe("ended");
  });

  it("error event moves to error with a message", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("error", { errorMsg: "boom" }));
    expect(result.current.status).toBe("error");
    expect(result.current.errorMessage).toBeTruthy();
  });

  it("start() rejection moves to error", async () => {
    mockVapi.start.mockRejectedValueOnce(new Error("join failed"));
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    expect(result.current.status).toBe("error");
  });

  it("toggleMute flips state and informs vapi", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => result.current.toggleMute());
    expect(result.current.muted).toBe(true);
    expect(mockVapi.setMuted).toHaveBeenCalledWith(true);
  });

  it("start() from ended state restarts the call", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => emit("call-end"));
    await act(async () => result.current.start(ASSISTANT));
    expect(result.current.status).toBe("connecting");
    expect(mockVapi.start).toHaveBeenCalledTimes(2);
  });

  // --- Regression tests for the production bugs (2026-07-14) ---

  it("REGRESSION: creates a fresh client for every call (wedged instances can't poison the next call)", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-end"));
    await act(async () => result.current.start(ASSISTANT));
    expect(vi.mocked(createVapiClient)).toHaveBeenCalledTimes(2);
    expect(mockVapi.removeAllListeners).toHaveBeenCalled();
  });

  it("REGRESSION: stop during connecting ends the UI instantly (no dead button)", async () => {
    // start() promise never resolves — user taps End Practice mid-connect
    mockVapi.start.mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useVapiCall());
    act(() => {
      void result.current.start(ASSISTANT);
    });
    await act(async () => {});
    expect(result.current.status).toBe("connecting");
    act(() => result.current.stop());
    expect(result.current.status).toBe("ended");
    expect(mockVapi.stop).toHaveBeenCalled();
  });

  it("REGRESSION: SDK errors arriving after user-initiated stop are suppressed", async () => {
    mockVapi.start.mockReturnValueOnce(new Promise(() => {}));
    const { result } = renderHook(() => useVapiCall());
    act(() => {
      void result.current.start(ASSISTANT);
    });
    await act(async () => {});
    act(() => result.current.stop());
    // the this.call.join TypeError arrives late from the aborted start
    act(() =>
      emit("error", {
        type: "start-method-error",
        error: { message: "null is not an object (evaluating 'this.call.join')" },
      })
    );
    expect(result.current.status).toBe("ended");
    expect(result.current.errorMessage).toBeNull();
  });

  it("REGRESSION: mic permission denied surfaces a clear mic error, not an instant 'ended'", async () => {
    denyMic();
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    expect(result.current.status).toBe("error");
    expect(result.current.errorMessage?.toLowerCase()).toContain("microphone");
    expect(mockVapi.start).not.toHaveBeenCalled();
  });

  it("REGRESSION: start() resolving null (wedged SDK guard) becomes a visible error", async () => {
    mockVapi.start.mockResolvedValueOnce(null);
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    expect(result.current.status).toBe("error");
  });

  it("mute state resets for each new call", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("call-start"));
    act(() => result.current.toggleMute());
    expect(result.current.muted).toBe(true);
    act(() => emit("call-end"));
    await act(async () => result.current.start(ASSISTANT));
    expect(result.current.muted).toBe(false);
  });
});
