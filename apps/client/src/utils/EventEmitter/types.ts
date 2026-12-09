export type TListener<TPayload> = (payload: TPayload) => void;

export type TEventMap = Record<string, unknown>;

export type TEmitterOptions = {
  /** Label prefixed to error logs, usually the owning class name. */
  name?: string;
  /** Called when a listener throws. Defaults to console.error. */
  onListenerError?: (event: string, error: unknown) => void;
};
