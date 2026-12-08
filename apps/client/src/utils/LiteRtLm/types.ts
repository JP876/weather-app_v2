import type { Engine, EngineSettings } from "@litert-lm/core";

import type LiteRtConversation from "./Conversation";

export type TLiteRtState = "idle" | "loading" | "ready" | "error" | "disposed";

export type TLoadProgress = {
  stage: "creating-engine" | "ready-check";
};

export type TLiteRtEvents = {
  loading: TLoadProgress;
  ready: undefined;
  error: Error;
  conversationStarted: LiteRtConversation;
  conversationClosed: LiteRtConversation;
  stateChange: TLiteRtState;
  disposed: undefined;
};

export type TLiteRtListener<K extends keyof TLiteRtEvents> = (payload: TLiteRtEvents[K]) => void;

export type TCreateEngineOptions = {
  /** Cancels loading. Engine is released if the signal fires before the engine is returned. */
  signal?: AbortSignal;
};

export type TBenchmarkInfo = {
  prefillTokensPerSecond: number;
  decodeTokensPerSecond: number;
};

// ---- Minimal shapes of the SDK objects we use  -------------
export type TConversation = {
  sendMessageStreaming(prompt: string): AsyncIterable<{
    content: Array<{ type: string; text?: string }>;
  }>;
  cancel(): void;
  getBenchmarkInfo(): Promise<{
    lastPrefillTokensPerSecond: number;
    lastDecodeTokensPerSecond: number;
  }>;
};

export type TEngineFactory = (settings: EngineSettings) => Promise<Engine>;
