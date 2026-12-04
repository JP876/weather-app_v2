import type { TAction, TActionStatus } from "./types";

type TTrackerListener = (actions: readonly TAction[]) => void;

export class ActionTracker {
  private readonly actions = new Map<string, TAction>();
  private readonly listeners = new Set<TTrackerListener>();

  subscribe(listener: TTrackerListener): () => void {
    this.listeners.add(listener);
    listener([...this.actions.values()]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Runs `start` as a tracked action. `start` receives an abort signal and
   * `markRunning`, which it must call once the locks are granted and real work begins.
   */
  run<T>(
    label: string,
    start: (signal: AbortSignal, markRunning: () => void) => Promise<T>,
    options: { queueTimeoutMs?: number } = {},
  ): Promise<T> {
    const id = crypto.randomUUID();
    const controller = new AbortController();

    const action: TAction = {
      id,
      label,
      status: "queued",
      queuedAt: Date.now(),
      cancel: () => controller.abort(new DOMException("Cancelled by user", "AbortError")),
    };
    this.actions.set(id, action);
    this.notify();

    // The timeout only applies while queued, so it never interrupts running work.
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (options.queueTimeoutMs !== undefined) {
      timer = setTimeout(
        () => controller.abort(new DOMException("Timed out while waiting", "TimeoutError")),
        options.queueTimeoutMs,
      );
    }

    const markRunning = () => {
      clearTimeout(timer);
      action.status = "running";
      this.notify();
    };

    return start(controller.signal, markRunning)
      .then(
        (value) => {
          this.finish(id, "done");
          return value;
        },
        (error: unknown) => {
          const stopped =
            error instanceof DOMException &&
            (error.name === "AbortError" || error.name === "TimeoutError");
          this.finish(id, stopped ? "cancelled" : "failed");
          throw error;
        },
      )
      .finally(() => clearTimeout(timer));
  }

  private finish(id: string, status: TActionStatus) {
    const action = this.actions.get(id);
    if (action) action.status = status;
    this.notify();
    this.actions.delete(id);
    this.notify();
  }

  private notify() {
    const snapshot = [...this.actions.values()];
    this.listeners.forEach((listener) => listener(snapshot));
  }
}
