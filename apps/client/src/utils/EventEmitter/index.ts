import type { TEmitterOptions, TEventMap, TListener } from "./types";

class EventEmitter<TEvents extends TEventMap> {
  // Listeners are stored with a widened payload type; the public API keeps them typed.
  private listeners = new Map<keyof TEvents, Set<TListener<any>>>();
  private readonly name: string;
  private readonly onListenerError: (event: string, error: unknown) => void;

  constructor(options: TEmitterOptions = {}) {
    this.name = options.name ?? "EventEmitter";
    this.onListenerError =
      options.onListenerError ??
      ((event, error) => console.error(`[${this.name}] listener for "${event}" threw`, error));
  }

  /** Registers a listener and returns a function that removes it. */
  subscribe<K extends keyof TEvents>(event: K, listener: TListener<TEvents[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);

    // Capture the set so a later clear() doesn't turn this into a no-op on a new set.
    const bucket = set;
    return () => {
      bucket.delete(listener);
    };
  }

  /** Notifies all listeners for an event. A throwing listener never stops the others. */
  emit<K extends keyof TEvents>(event: K, payload: TEvents[K]): void {
    // Copy first so listeners can unsubscribe during notification.
    for (const listener of [...(this.listeners.get(event) ?? [])]) {
      try {
        listener(payload);
      } catch (error) {
        this.onListenerError(String(event), error);
      }
    }
  }

  /** Number of listeners for one event, or across all events when omitted. */
  listenerCount(event?: keyof TEvents): number {
    if (event !== undefined) return this.listeners.get(event)?.size ?? 0;
    let total = 0;
    for (const set of this.listeners.values()) total += set.size;
    return total;
  }

  /** Removes every listener. Call this when the owning object is released. */
  clear(): void {
    this.listeners.clear();
  }
}

export default EventEmitter;
