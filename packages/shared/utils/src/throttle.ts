export type Throttled<A extends unknown[]> = ((...args: A) => void) & {
  flush: () => void;
  cancel: () => void;
};

export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
): Throttled<A> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | undefined;
  let lastRun = 0;

  const invoke = () => {
    timer = undefined;
    if (!pending) return;
    const args = pending;
    pending = undefined;
    lastRun = Date.now();
    fn(...args);
  };

  const throttled = ((...args: A) => {
    pending = args;
    const remaining = waitMs - (Date.now() - lastRun);
    if (remaining <= 0) {
      clearTimeout(timer);
      invoke();
    } else if (timer === undefined) {
      timer = setTimeout(invoke, remaining);
    }
  }) as Throttled<A>;

  throttled.flush = () => {
    clearTimeout(timer);
    invoke();
  };

  throttled.cancel = () => {
    clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  };

  return throttled;
}
