export class ContextFullError extends Error {
  override name = "ContextFullError";
  constructor(name: string, options?: ErrorOptions) {
    super(name, options);
  }
}
