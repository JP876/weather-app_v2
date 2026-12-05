import { throttle } from "@weather-sphere/utils";
import type { TAction, TActionStatus, TTrackerListener } from "./types";

type TActionTrackerConfig = {
  visibleAfterFinish?: number;
};

const DEFAULT_CONFIG: TActionTrackerConfig = {
  visibleAfterFinish: 2_000,
};

export class ActionTracker {
  private readonly actions = new Map<string, TAction>();
  private readonly listeners = new Set<TTrackerListener>();

  private config = DEFAULT_CONFIG;

  constructor(config: TActionTrackerConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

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
    start: (
      signal: AbortSignal,
      markRunning: () => void,
      markProgress: (loaded: number, total?: number) => void,
    ) => Promise<T>,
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
      // Cancelled while queued: don't resurrect the action as running.
      if (controller.signal.aborted) return;
      action.status = "running";
      this.notify();
    };

    const emitProgress = throttle((loaded: number, total?: number) => {
      // Ignore late updates from a download that was already cancelled or finished.
      if (action.status !== "running") return;
      action.progress = { loaded, total };
      this.notify();
    }, 200);
    const markProgress = (loaded: number, total?: number) => emitProgress(loaded, total);

    return start(controller.signal, markRunning, markProgress)
      .then(
        (value) => {
          emitProgress.flush(); // emit the last progress while still running
          this.finish(id, "done");
          return value;
        },
        (error: unknown) => {
          emitProgress.flush();
          const reason = controller.signal.reason;
          const status: TActionStatus = !controller.signal.aborted
            ? "failed"
            : reason instanceof DOMException && reason.name === "AbortError"
              ? "cancelled"
              : "failed"; // TimeoutError
          this.finish(id, status);
          throw error;
        },
      )
      .finally(() => {
        clearTimeout(timer);
        emitProgress.cancel();
      });
  }

  private finish(id: string, status: TActionStatus) {
    const action = this.actions.get(id);
    if (!action) return;
    action.status = status;
    this.notify();
    setTimeout(() => {
      this.actions.delete(id);
      this.notify();
    }, this.config.visibleAfterFinish);
  }

  private notify() {
    const snapshot = [...this.actions.values()];
    this.listeners.forEach((listener) => listener(snapshot));
  }
}
