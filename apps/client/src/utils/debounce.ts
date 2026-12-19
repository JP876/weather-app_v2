type TDebouncedResult<TArgs extends unknown[], TThis> = {
  debounced: (this: TThis, ...args: TArgs) => void;
  cancel: () => void;
  flush: () => void;
  readonly isDebouncing: boolean;
};

function debounce<TArgs extends unknown[], TThis>(
  cb: (this: TThis, ...args: TArgs) => void,
  options: { delay?: number } = {},
): TDebouncedResult<TArgs, TThis> {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: TArgs | null = null;
  let lastThis: TThis | null = null;

  function invoke() {
    if (lastArgs && lastThis) {
      cb.apply(lastThis, lastArgs);
      lastArgs = null;
      lastThis = null;
    }
    timeoutId = null;
  }

  return {
    debounced(this: TThis, ...args: TArgs) {
      lastArgs = args;
      lastThis = this;

      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      timeoutId = setTimeout(() => {
        timeoutId = null;
        invoke();
      }, options.delay || 500);
    },
    cancel() {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      timeoutId = null;
      lastArgs = null;
      lastThis = null;
    },
    flush() {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      timeoutId = null;
      invoke();
    },
    get isDebouncing() {
      return timeoutId !== null;
    },
  };
}

export default debounce;
