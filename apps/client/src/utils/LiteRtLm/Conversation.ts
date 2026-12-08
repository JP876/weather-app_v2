import type { Conversation, Message } from "@litert-lm/core";

import { textOf } from "./utils";

class LiteRtConversation {
  private closed = false;
  private conversation: Conversation | null = null;
  private onClose: (self: LiteRtConversation) => void;

  constructor(conversation: Conversation, onClose: (self: LiteRtConversation) => void) {
    this.conversation = conversation;
    this.onClose = onClose;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  /**
   * Streams text for one turn. Aborting the signal cancels generation.
   * After an abort, this conversation cannot send again: close it and start a new one.
   */
  async *sendMessage(prompt: string, signal?: AbortSignal): AsyncGenerator<string> {
    if (this.closed) throw new Error("Conversation is closed");
    signal?.throwIfAborted();

    const reader = this.conversation!.sendMessageStreaming(prompt).getReader();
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
        for (const text of textOf(value)) {
          signal?.throwIfAborted(); // checked before every yield
          yield text;
        }
      }
      // After an abort, read() returns done, so check again to surface the abort.
      signal?.throwIfAborted();
    } finally {
      signal?.removeEventListener("abort", onAbort);
      // Breaking out of the consumer loop early must also stop generation.
      if (!finished) await reader.cancel().catch(() => {});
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
