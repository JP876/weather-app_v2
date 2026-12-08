import type { Conversation, Message, MessageLike } from "@litert-lm/core";

class LiteRtConversation {
  private closed = false;
  private conversation: Conversation | null = null;
  private onClose: (self: LiteRtConversation) => void;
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

  /**
   * Streams text for one turn. Aborting the signal cancels generation.
   * After an abort, this conversation cannot send again: close it and start a new one.
   */
  async *sendMessageStreaming(message: MessageLike, signal?: AbortSignal): AsyncGenerator<Message> {
    if (this.closed) throw new Error("Conversation is closed");
    signal?.throwIfAborted();

    const reader = this.conversation!.sendMessageStreaming(message).getReader();
    // reader.cancel() propagates to Conversation.cancel(), which stops the native task.
    const onAbort = () => void reader.cancel();
    signal?.addEventListener("abort", onAbort, { once: true });

    let finished = false;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          finished = true;
          break;
        }
        signal?.throwIfAborted(); // checked before every yield
        yield value;
      }
      // After an abort, read() returns done, so check again to surface the abort.
      signal?.throwIfAborted();
    } finally {
      signal?.removeEventListener("abort", onAbort);
      // Breaking out of the consumer loop early must also stop generation.
      if (!finished) await reader.cancel().catch(() => {});
    }
  }

  async sendMessage(message: MessageLike, signal?: AbortSignal): Promise<Message> {
    if (this.closed) throw new Error("Conversation is closed");
    signal?.throwIfAborted();

    // Non-streaming calls have no reader to cancel, so abort via the SDK's cancel().
    const onAbort = () => this.conversation!.cancel();
    signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const response = await this.conversation!.sendMessage(message);
      signal?.throwIfAborted();
      return response;
    } finally {
      signal?.removeEventListener("abort", onAbort);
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
    await this.conversation!.delete();
    this.onClose(this);
  }
}

export default LiteRtConversation;
