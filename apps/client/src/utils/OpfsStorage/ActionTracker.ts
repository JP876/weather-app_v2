import { throttle } from "@weather-sphere/utils";
import type {
  TAction,
  TActionFilter,
  TActionOperation,
  TActionStatus,
  TActionTrackerConfig,
  TRunOptions,
  TSubscription,
  TTrackerListener,
} from "./types";
import { ACTIVE_STATUSES, DEFAULT_CONFIG, TERMINAL_STATUSES } from "./consts";

export class ActionTracker {
  private readonly actions = new Map<string, TAction>();
  private readonly subscriptions = new Set<TSubscription>();
  private readonly config: Required<TActionTrackerConfig>;

  constructor(config: TActionTrackerConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Subscribes to tracker updates. Filters combine with AND.
   *
   * When `operation` is set, the listener runs only if a matching action is
   * active (`queued` or `running`). With `includeFinished` (default `true`), it
   * also runs once for each matching action that reaches a terminal state.
   */
  subscribe(listener: TTrackerListener, filter?: TActionFilter): () => void {
    const subscription: TSubscription = {
      listener,
      filter,
      reportedFinished: new Set(),
    };
    this.subscriptions.add(subscription);
    this.deliver(subscription);

    return () => {
      this.subscriptions.delete(subscription);
    };
  }

  getAction(id: string): TAction | undefined {
    return this.actions.get(id);
  }

  cancelAction(id: string): boolean {
    const action = this.getAction(id);
    if (!action || (action.status !== "queued" && action.status !== "running")) {
      return false;
    }
    action.cancel();
    return true;
  }

  run<T>(
    label: string,
    operation: TActionOperation,
    start: (
      signal: AbortSignal,
      markRunning: () => void,
      markProgress: (loaded: number, total?: number) => void,
    ) => Promise<T>,
    options: TRunOptions = {},
  ): Promise<T> {
    const id = crypto.randomUUID();
    const controller = new AbortController();

    const action: TAction = {
      id,
      label,
      status: "queued",
      queuedAt: Date.now(),
      operation,
      cancel: () => {
        controller.abort(new DOMException("Cancelled by user", "AbortError"));
      },
    };

    this.actions.set(id, action);
    options.onCreated?.(id);
    this.notify();

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (options.queueTimeoutMs !== undefined) {
      timer = setTimeout(
        () => controller.abort(new DOMException("Timed out while waiting", "TimeoutError")),
        options.queueTimeoutMs,
      );
    }

    const markRunning = () => {
      clearTimeout(timer);
      if (controller.signal.aborted) return;
      action.status = "running";
      this.notify();
    };

    const emitProgress = throttle((loaded: number, total?: number) => {
      if (action.status !== "running") return;
      action.progress = { loaded, total };
      this.notify();
    }, this.config.progressThrottleMs);

    return start(controller.signal, markRunning, emitProgress)
      .then(
        (value) => {
          emitProgress.flush();
          this.finish(id, "done");
          return value;
        },
        (error: unknown) => {
          emitProgress.flush();
          const reason = controller.signal.reason;
          const status: TActionStatus =
            controller.signal.aborted &&
            reason instanceof DOMException &&
            reason.name === "AbortError"
              ? "cancelled"
              : "failed";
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

  private select(filter?: TActionFilter): TAction[] {
    const all = [...this.actions.values()];
    if (!filter) return all;

    const { operation } = filter;
    const operations =
      operation === undefined ? undefined : Array.isArray(operation) ? operation : [operation];

    return all.filter(
      (action) =>
        (filter.id === undefined || action.id === filter.id) &&
        (filter.label === undefined || action.label === filter.label) &&
        (operations === undefined || operations.includes(action.operation)),
    );
  }

  private deliver(subscription: TSubscription) {
    const { listener, filter, reportedFinished } = subscription;
    const matching = this.select(filter);

    if (filter?.operation !== undefined) {
      const includeFinished = filter.includeFinished ?? true;
      const hasActive = matching.some((action) => ACTIVE_STATUSES.has(action.status));
      const newlyFinished = matching.filter(
        (action) => TERMINAL_STATUSES.has(action.status) && !reportedFinished.has(action.id),
      );

      if (!hasActive && !(includeFinished && newlyFinished.length > 0)) {
        return;
      }

      if (includeFinished) {
        for (const action of newlyFinished) {
          reportedFinished.add(action.id);
        }
      }
    }

    // Forget finished ids that have been removed from the tracker.
    const present = new Set(matching.map((action) => action.id));
    for (const id of reportedFinished) {
      if (!present.has(id)) reportedFinished.delete(id);
    }

    listener(matching);
  }

  private notify() {
    for (const subscription of [...this.subscriptions]) {
      this.deliver(subscription);
    }
  }
}
