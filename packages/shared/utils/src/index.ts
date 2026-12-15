import Papa, { type ParseConfig, type ParseResult } from "papaparse";
import tzLookup from "@photostructure/tz-lookup";

export * from "./stream";
export * from "./throttle";

export type TResult<T, E = Error> = [E, null] | [null, T];

export async function withCatch<T, E = Error>(promise: Promise<T>): Promise<TResult<T, E>> {
  try {
    return [null, await promise];
  } catch (error) {
    const normalized = error ?? new Error("Promise rejected with a nullish value");
    return [normalized as E, null];
  }
}

type TWithFetchOptions = {
  delay?: number;
};

export type TWithFetchErrors =
  | { type: "NETWORK_ERROR"; error: Error }
  | { type: "API_ERROR"; error: Error }
  | { type: "ABORT_ERROR"; error: Error };

export async function withFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  options?: TWithFetchOptions,
): Promise<[null, Response] | [TWithFetchErrors, null]> {
  let res: Response | null = null;

  try {
    [res] = await Promise.all([
      fetch(input, init),
      new Promise((resolve) => setTimeout(resolve, options?.delay || 0)),
    ]);
  } catch (err: unknown) {
    const error = err as Error;
    return [{ type: "NETWORK_ERROR", error }, null];
  }

  if (!res.ok) {
    const error = new Error(`Failed to fetch resources. Status text: ${res.statusText}`);
    return [{ type: "API_ERROR", error }, null];
  }

  return [null, res];
}

export async function readCSVFile<T>(
  csvString: string | Papa.LocalFile,
  options?: Omit<ParseConfig<T, string>, "complete" | "error">,
): Promise<ParseResult<T>> {
  return new Promise((resolve, reject) => {
    return Papa.parse<T>(csvString, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      ...options,
      complete: (results: ParseResult<T>) => resolve(results),
      error: (err: Error) => reject(err),
    });
  });
}

export const findTimezone = (lat: number, lng: number) => tzLookup(lat, lng);
