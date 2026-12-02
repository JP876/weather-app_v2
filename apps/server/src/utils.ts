export const parseCoordinate = (value: unknown, min: number, max: number) => {
  if (typeof value !== "string" || value.trim() === "") return;

  const text = value.trim();
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

  if (!decimal.test(text)) return;

  const finalValue = Number(text);
  if (Number.isFinite(finalValue) && finalValue >= min && finalValue <= max) {
    return finalValue;
  }
  return;
};
