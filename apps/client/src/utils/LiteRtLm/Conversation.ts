import type { Conversation, Message, MessageLike } from "@litert-lm/core";

import type { TConversationEvents, TConversationListener, TTurnOutcome } from "./types";
import EventEmitter from "../EventEmitter";
import { ContextFullError } from "./errors";

class LiteRtConversation {
  private closed = false;
  private conversation: Conversation | null = null;
  private onClose: (self: LiteRtConversation) => void;
  private events = new EventEmitter<TConversationEvents>({ name: "LiteRtConversation" });
  private activeTurn: string | null = null;
  private _id: string;

  constructor(id: string, conversation: Conversation, onClose: (self: LiteRtConversation) => void) {
    this.conversation = conversation;
    this.onClose = onClose;
    this._id = id;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  get id() {
    return this._id;
  }

  subscribe<K extends keyof TConversationEvents>(
    event: K,
    listener: TConversationListener<K>,
  ): () => void {
    return this.events.subscribe(event, listener);
  }

  // ---- Turn lifecycle ----
  private beginTurn(): string {
    if (this.closed) throw new Error("Conversation is closed");
    if (this.activeTurn) throw new Error("A message is already in progress");
    const turnId = crypto.randomUUID();
    this.activeTurn = turnId;
    this.events.emit("messageStart", { conversationId: this._id, turnId });
    return turnId;
  }

  /** Emits exactly one terminal event per turn and releases the turn slot. */
  private finishTurn(turnId: string, outcome: TTurnOutcome, error?: Error): void {
    if (this.activeTurn !== turnId) return;

    this.activeTurn = null;
    const payload = { conversationId: this._id, turnId };

    switch (outcome) {
      case "completed":
        this.events.emit("messageEnd", payload);
        break;
      case "cancelled":
        this.events.emit("messageCancelled", payload);
        break;
      case "error":
        this.events.emit("messageError", {
          ...payload,
          error: error ?? new Error("Unknown error"),
        });
        break;
    }
  }

  /**
   * Streams text for one turn. Aborting the signal cancels generation.
   * After an abort, this conversation cannot send again: close it and start a new one.
   */
  async *sendMessageStreaming(message: MessageLike, signal?: AbortSignal): AsyncGenerator<Message> {
    if (this.closed) throw new Error("Conversation is closed");
    const turnId = this.beginTurn();

    const reader = this.conversation!.sendMessageStreaming(message).getReader();
    // reader.cancel() propagates to Conversation.cancel(), which stops the native task.
    const onAbort = () => void reader.cancel();
    signal?.addEventListener("abort", onAbort, { once: true });

    // Default covers the consumer breaking out early, which counts as cancellation.
    let outcome: TTurnOutcome = "cancelled";
    let failure: Error | undefined;
    let finished = false;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          finished = true;
          break;
        }
        signal?.throwIfAborted(); // checked before every yield
        this.events.emit("token", { conversationId: this._id, turnId, chunk: value });
        yield value;
      }
      // After an abort, read() returns done, so check again to surface the abort.
      signal?.throwIfAborted();
      outcome = "completed";
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (signal?.aborted) {
        outcome = "cancelled";
      } else {
        outcome = "error";
        failure = error;
      }

      if (
        error.message.includes("Max number of tokens reached") ||
        error.message.includes("Not enough space left in the context window for the input:")
      ) {
        throw new ContextFullError(error.message, { ...error });
      }
      throw error;
    } finally {
      signal?.removeEventListener("abort", onAbort);
      if (!finished) await reader.cancel().catch(() => {});
      this.finishTurn(turnId, outcome, failure);
    }
  }

  async sendMessage(message: MessageLike, signal?: AbortSignal): Promise<Message> {
    if (this.closed) throw new Error("Conversation is closed");
    signal?.throwIfAborted();
    const turnId = this.beginTurn();

    // Non-streaming calls have no reader to cancel, so abort via the SDK's cancel().
    const onAbort = () => this.cancel();
    signal?.addEventListener("abort", onAbort, { once: true });

    let outcome: TTurnOutcome = "cancelled";
    let failure: Error | undefined;

    try {
      const response = await this.conversation!.sendMessage(message);
      signal?.throwIfAborted();
      outcome = "completed";
      return response;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (signal?.aborted) {
        outcome = "cancelled";
      } else {
        outcome = "error";
        failure = error;
      }

      if (
        error.message.includes("Max number of tokens reached") ||
        error.message.includes("Not enough space left in the context window for the input:")
      ) {
        throw new ContextFullError(error.message, { ...error });
      }
      throw error;
    } finally {
      signal?.removeEventListener("abort", onAbort);
      this.finishTurn(turnId, outcome, failure);
    }
  }

  /** Stops in-flight generation. The conversation is unusable afterwards. */
  cancel(): void {
    this.conversation!.cancel();
  }

  getHistory(): Promise<Message[]> {
    return this.conversation!.getHistory();
  }

  getTokenCount(): Promise<number> {
    return this.conversation!.getTokenCount();
  }

  /** Returns the SDK's benchmark object for the most recent generation. */
  getBenchmarkInfo() {
    return this.conversation!.getBenchmarkInfo();
  }

  /** Releases native resources. Idempotent. */
  async delete(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    // Stop any in-flight turn before releasing native resources.
    if (this.activeTurn) this.conversation!.cancel();
    await this.conversation!.delete();
    this.onClose(this);
    this.events.emit("closed", { conversationId: this._id });
  }
}

export default LiteRtConversation;
