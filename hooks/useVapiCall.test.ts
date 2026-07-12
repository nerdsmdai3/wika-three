import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock the Vapi SDK with a minimal event emitter
const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
const mockVapi = {
  on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
    (handlers[event] ??= []).push(cb);
  }),
  start: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn(),
  setMuted: vi.fn(),
  removeAllListeners: vi.fn(),
};
function emit(event: string, ...args: unknown[]) {
  (handlers[event] ?? []).forEach((cb) => cb(...args));
}

vi.mock("@/lib/vapi", () => ({
  createVapiClient: () => mockVapi,
  getVapiConfig: () => ({ publicKey: "pk" }),
}));

import { useVapiCall } from "./useVapiCall";

const ASSISTANT = { name: "Wika tl-en", firstMessage: "Kumusta" } as never;

beforeEach(() => {
  for (const k of Object.keys(handlers)) delete handlers[k];
  vi.clearAllMocks();
  mockVapi.start.mockResolvedValue(undefined);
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

  it("stop() calls vapi.stop()", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => result.current.stop());
    expect(mockVapi.stop).toHaveBeenCalled();
  });

  it("error event moves to error with a message", async () => {
    const { result } = renderHook(() => useVapiCall());
    await act(async () => result.current.start(ASSISTANT));
    act(() => emit("error", { errorMsg: "boom" }));
    expect(result.current.status).toBe("error");
    expect(result.current.errorMessage).toBeTruthy();
  });

  it("start() rejection (e.g. mic denied) moves to error", async () => {
    mockVapi.start.mockRejectedValueOnce(new Error("Permission denied"));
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
});
