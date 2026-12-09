import type { Engine, EngineSettings, Message } from "@litert-lm/core";

import type LiteRtConversation from "./Conversation";

export type TLiteRtState = "idle" | "loading" | "ready" | "error" | "disposed";

export type TLoadProgress = {
  stage: "creating-engine" | "ready-check";
};

export type TConversationEventEnvelope = {
  [K in keyof TConversationEvents]: {
    conversationId: string;
    event: K;
    payload: TConversationEvents[K];
  };
}[keyof TConversationEvents];

export type TLiteRtEvents = {
  stateChange: TLiteRtState;
  loading: { stage: string };
  ready: void;
  error: Error;
  disposed: void;
  conversationStarted: LiteRtConversation;
  conversationClosed: LiteRtConversation;
  conversationEvent: TConversationEventEnvelope;
};

export type TConversationEvents = {
  messageStart: { conversationId: string; turnId: string };
  token: { conversationId: string; turnId: string; chunk: Message };
  messageEnd: { conversationId: string; turnId: string };
  messageCancelled: { conversationId: string; turnId: string };
  messageError: { conversationId: string; turnId: string; error: Error };
  closed: { conversationId: string };
};

export type TConversationListener<K extends keyof TConversationEvents> = (
  payload: TConversationEvents[K],
) => void;

export type TTurnOutcome = "completed" | "cancelled" | "error";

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
