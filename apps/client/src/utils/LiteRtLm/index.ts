import {
  Conversation,
  Engine,
  type ConversationConfig,
  type EngineSettings,
} from "@litert-lm/core";

import LiteRtConversation from "./Conversation";
import type {
  TConversationEventEnvelope,
  TConversationEvents,
  TCreateEngineOptions,
  TEngineFactory,
  TLiteRtEvents,
  TLiteRtListener,
  TLiteRtState,
} from "./types";
import EventEmitter from "../EventEmitter";

const defaultEngineFactory = (settings: EngineSettings) => Engine.create(settings);

const FORWARDED_EVENTS: ReadonlyArray<keyof TConversationEvents> = [
  "messageStart",
  "token",
  "messageEnd",
  "messageCancelled",
  "messageError",
  "closed",
];

class LiteRtLM {
  private engine: Engine | null = null;
  private engineFactory: TEngineFactory;
  private conversations = new Map<string, LiteRtConversation>();
  private _state: TLiteRtState = "idle";
  private pendingCreate?: Promise<Engine | undefined>;
  private events = new EventEmitter<TLiteRtEvents>({ name: "LiteRtLM" });

  constructor(engineFactory?: TEngineFactory) {
    this.engineFactory = engineFactory || defaultEngineFactory;
  }

  get state(): TLiteRtState {
    return this._state;
  }

  get isReady(): boolean {
    return this._state === "ready";
  }

  /** All open conversations, in creation order. */
  get openConversations(): readonly LiteRtConversation[] {
    return [...this.conversations.values()];
  }

  /** Returns an open conversation by id, or undefined if it was closed or never existed. */
  getConversation(id: string): LiteRtConversation | undefined {
    return this.conversations.get(id);
  }

  // ---- Events ----
  /** Returns an unsubscribe function. */
  subscribe<K extends keyof TLiteRtEvents>(event: K, listener: TLiteRtListener<K>): () => void {
    return this.events.subscribe(event, listener);
  }

  private setState(next: TLiteRtState): void {
    if (this._state === next) return;
    this._state = next;
    this.events.emit("stateChange", next);
  }

  private assertNotDisposed(): void {
    if (this._state === "disposed") throw new Error("LiteRtLM has been disposed");
  }

  /** Re-emits one conversation event on the engine-level channel, tagged with its conversation id. */
  private forwardConversationEvent<K extends keyof TConversationEvents>(
    conversation: LiteRtConversation,
    event: K,
  ): void {
    conversation.subscribe(event, (payload) => {
      // The cast is needed because TS can't correlate K with the matching union member.
      const envelope = {
        conversationId: conversation.id,
        event,
        payload,
      } as TConversationEventEnvelope;
      this.events.emit("conversationEvent", envelope);
    });
  }

  // ---- Lifecycle ----
  private async createInternal(engineSettings: EngineSettings, options: TCreateEngineOptions = {}) {
    this.setState("loading");
    this.events.emit("loading", { stage: "creating-engine" });

    try {
      options.signal?.throwIfAborted();
      const engine = await this.engineFactory(engineSettings);
      // If the caller aborted or delete() ran while loading, release the engine.
      if (options.signal?.aborted || this._state === "disposed") {
        await engine.delete();
        options.signal?.throwIfAborted();
        return;
      }

      this.engine = engine;
      this.events.emit("loading", { stage: "ready-check" });
      this.setState("ready");
      this.events.emit("ready", undefined);

      return this.engine;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (this._state !== "disposed") this.setState("error");
      this.events.emit("error", error);
      throw error;
    }
  }

  /**
   * Loads the model. Concurrent calls share one in-flight promise.
   * Call this inside storage.read(name, fn) so the file lock covers initialization.
   */
  create(
    engineSettings: EngineSettings,
    options: TCreateEngineOptions = {},
  ): Promise<Engine | undefined> {
    this.assertNotDisposed();

    if (this.engine && this._state === "ready") {
      return Promise.resolve(this.engine);
    }
    if (this.pendingCreate) return this.pendingCreate;

    this.pendingCreate = this.createInternal(engineSettings, options).finally(() => {
      this.pendingCreate = undefined;
    });
    return this.pendingCreate;
  }

  /**
   * Closes open conversations, closes the engine, and emits 'disposed'.
   * Safe to call while loading: the in-flight create releases its engine when it finishes.
   * The instance cannot be reused; create a new LiteRtLM instead.
   */
  async delete(): Promise<void> {
    if (this._state === "disposed") return;
    // Flag first so an in-flight createInternal releases its engine instead of marking ready.
    this.setState("disposed");

    for (const conversation of [...this.conversations.values()]) {
      await conversation.delete();
    }

    const engine = this.engine;
    this.engine = null;

    try {
      await engine?.delete();
    } finally {
      this.events.emit("disposed", undefined);
      this.events.clear();
    }
  }

  // ---- Conversations ----
  /** Opens a conversation. Requires a ready engine. */
  async startConversation(config: ConversationConfig = {}): Promise<LiteRtConversation> {
    this.assertNotDisposed();
    if (!this.engine || this.state !== "ready") {
      throw new Error(`Cannot start conversation in state "${this.state}"`);
    }

    const inner: Conversation = await this.engine.createConversation(config);
    const id = crypto.randomUUID();

    const conversation = new LiteRtConversation(id, inner, (c) => {
      this.conversations.delete(c.id);
      this.events.emit("conversationClosed", c);
    });

    // The conversation's own emitter is cleared on delete(), so these forwarders are released with it.
    for (const event of FORWARDED_EVENTS) {
      this.forwardConversationEvent(conversation, event);
    }

    this.conversations.set(id, conversation);
    this.events.emit("conversationStarted", conversation);

    return conversation;
  }
}

export default LiteRtLM;
