import {
  Conversation,
  Engine,
  type ConversationConfig,
  type EngineSettings,
} from "@litert-lm/core";

import LiteRtConversation from "./Conversation";
import type {
  TCreateEngineOptions,
  TEngineFactory,
  TLiteRtEvents,
  TLiteRtListener,
  TLiteRtState,
} from "./types";

const defaultEngineFactory = (settings: EngineSettings) => Engine.create(settings);

class LiteRtLM {
  private engine: Engine | null = null;
  private engineFactory: TEngineFactory;
  private conversations = new Map<string, LiteRtConversation>();
  private _state: TLiteRtState = "idle";
  private pendingCreate?: Promise<void>;
  private listeners = new Map<keyof TLiteRtEvents, Set<(p: unknown) => void>>();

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
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const fn = listener as (p: unknown) => void;
    set.add(fn);
    return () => {
      set!.delete(fn);
    };
  }

  private emit<K extends keyof TLiteRtEvents>(event: K, payload: TLiteRtEvents[K]): void {
    // Copy first so listeners can unsubscribe during notification.
    for (const listener of [...(this.listeners.get(event) ?? [])]) {
      try {
        listener(payload);
      } catch (err) {
        // A faulty listener must not break the engine lifecycle.
        console.error(`[LiteRtLM] listener for "${event}" threw`, err);
      }
    }
  }

  private setState(next: TLiteRtState): void {
    if (this._state === next) return;
    this._state = next;
    this.emit("stateChange", next);
  }

  private assertNotDisposed(): void {
    if (this._state === "disposed") throw new Error("LiteRtLM has been disposed");
  }

  private async createInternal(
    engineSettings: EngineSettings,
    options: TCreateEngineOptions = {},
  ): Promise<void> {
    this.setState("loading");
    this.emit("loading", { stage: "creating-engine" });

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
      this.emit("loading", { stage: "ready-check" });
      this.setState("ready");
      this.emit("ready", undefined);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (this._state !== "disposed") this.setState("error");
      this.emit("error", error);
      throw error;
    }
  }

  /**
   * Closes open conversations, closes the engine, and emits 'disposed'.
   * The instance cannot be reused; create a new LiteRtLM instead.
   */
  async delete(): Promise<void> {
    if (this._state === "disposed" || !this.engine) return;
    // Flag first so an in-flight createInternal releases its engine instead of marking ready.
    this.setState("disposed");
    for (const [, conversation] of [...this.conversations.entries()]) {
      await conversation.delete();
    }

    const engine = this.engine;
    this.engine = null;

    try {
      await engine.delete();
    } finally {
      this.emit("disposed", undefined);
    }
  }

  /**
   * Loads the model. Concurrent calls share one in-flight promise.
   * Call this inside storage.read(name, fn) so the file lock covers initialization.
   */
  create(engineSettings: EngineSettings, options: TCreateEngineOptions = {}): Promise<void> {
    this.assertNotDisposed();
    if (this._state === "ready") return Promise.resolve();
    if (this.pendingCreate) return this.pendingCreate;

    this.pendingCreate = this.createInternal(engineSettings, options).finally(() => {
      this.pendingCreate = undefined;
    });
    return this.pendingCreate;
  }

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
      this.emit("conversationClosed", c);
    });

    this.conversations.set(id, conversation);
    this.emit("conversationStarted", conversation);

    return conversation;
  }
}

export default LiteRtLM;
