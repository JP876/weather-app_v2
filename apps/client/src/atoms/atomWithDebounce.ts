import { atom, type SetStateAction } from "jotai";

type TAtomValue = object | string | number | boolean | null | undefined;

function atomWithDebounce<T extends TAtomValue>(
  initialValue: T,
  options: { delay?: number; shouldDebounceOnReset?: boolean } = {},
) {
  const prevTimeoutAtom = atom<ReturnType<typeof setTimeout> | undefined>(undefined);
  const _currentValueAtom = atom(initialValue);
  const isDebouncingAtom = atom(false);
  const baseDebouncedValueAtom = atom(initialValue);

  const debouncedValueAtom = atom(
    (get) => get(baseDebouncedValueAtom),
    (get, set, update: SetStateAction<T>) => {
      clearTimeout(get(prevTimeoutAtom));

      const prevValue = get(_currentValueAtom);
      const nextValue = update instanceof Function ? update(prevValue) : update;

      const onDebounceStart = () => {
        set(_currentValueAtom, nextValue);
        set(isDebouncingAtom, true);
      };

      const onDebounceEnd = () => {
        set(baseDebouncedValueAtom, nextValue);
        set(isDebouncingAtom, false);
      };

      onDebounceStart();
      if (!options.shouldDebounceOnReset && nextValue === initialValue) {
        onDebounceEnd();
        return;
      }
      set(prevTimeoutAtom, setTimeout(onDebounceEnd, options.delay || 500));
    },
  );

  const cancelAtom = atom(null, (get, set) => {
    clearTimeout(get(prevTimeoutAtom));
    set(prevTimeoutAtom, undefined);
    set(isDebouncingAtom, false);
  });

  const flushAtom = atom(null, (get, set) => {
    clearTimeout(get(prevTimeoutAtom));
    set(prevTimeoutAtom, undefined);
    set(baseDebouncedValueAtom, get(_currentValueAtom));
    set(isDebouncingAtom, false);
  });

  return {
    currentValueAtom: atom((get) => get(_currentValueAtom)),
    debouncedValueAtom,
    isDebouncingAtom,
    cancelAtom,
    flushAtom,
  };
}

export const { currentValueAtom, debouncedValueAtom, isDebouncingAtom, cancelAtom, flushAtom } =
  atomWithDebounce<string>("");

export default atomWithDebounce;
