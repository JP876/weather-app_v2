import type { MessageLike } from "@litert-lm/core";
import type { TCity, TCurrentWeatherData, TWeatherData } from "@weather-sphere/types";
import { withCatch, withFetch } from "@weather-sphere/utils";
import type Fuse from "fuse.js";

import { db } from "../../../utils/db";
import type LiteRtLM from "../../../utils/LiteRtLm";
import type LiteRtConversation from "../../../utils/LiteRtLm/Conversation";
import { textOf } from "../../../utils/LiteRtLm/utils";
import { ROUTER_INSTRUCTIONS } from "./consts";
import type {
  TChatStage,
  TCityMatch,
  TConversationResult,
  TRoute,
  TSendMessageErrors,
} from "./types";

export function parseRoute(raw: string): TRoute {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return { tool: "none" };

  try {
    const json = JSON.parse(match[0]);
    if (json.tool === "get_forecast" && typeof json.args?.city === "string") {
      return {
        tool: "get_forecast",
        args: {
          city: json.args.city,
          country: json.args.country || null,
          days: Number(json.args.days) || 1,
        },
      };
    }
  } catch {
    // Malformed JSON falls through to the default below.
  }
  return { tool: "none" };
}

export const toolResultPromptWithSummary = (
  question: string,
  outcome: unknown,
) => `User question: ${question}
  Tool result: ${JSON.stringify(outcome)}
  The tool has already run. Answer the user's question in plain text using only this data. Do not return JSON.
  Give the forecast as a short list with one line per day, showing the date, the minimum and maximum temperatures, and the rain percentage.
  Then end with a summary of exactly two sentences. The first sentence states the overall conditions for the period.
  The second sentence gives one practical tip, such as what to wear or whether to bring an umbrella.`;

export class SendMessageError extends Error {
  private _reason: string;
  override name = "SendMesageError";

  constructor(message: string = "", reason: TSendMessageErrors, options?: ErrorOptions) {
    super(message, options);
    this._reason = reason;
  }

  get reason() {
    return this._reason;
  }
}

export const handleFetchForecast = async (
  lat: string,
  lng: string,
  signal?: AbortSignal,
): Promise<[SendMessageError, null] | [null, TWeatherData]> => {
  const [error, res] = await withFetch(`/api/v1/weather/forecast?lat=${lat}&lng=${lng}`, {
    signal,
  });
  if (error) {
    return [new SendMessageError(error.error.message, "FETCH_FORECAST"), null];
  }
  const forecastData = (await res.json()) as { results: TWeatherData };
  return [null, forecastData.results];
};

export const handleFetchCurrentWeather = async (
  lat: string,
  lng: string,
  signal?: AbortSignal,
): Promise<[SendMessageError, null] | [null, TCurrentWeatherData]> => {
  const [error, res] = await withFetch(
    `/api/v1/weather/forecast?lat=${lat}&lng=${lng}&current=true`,
    { signal },
  );
  if (error) {
    return [new SendMessageError(error.error.message, "FETCH_FORECAST"), null];
  }
  const forecastData = (await res.json()) as { results: TCurrentWeatherData };
  return [null, forecastData.results];
};

export const matchCity = async (
  fuse: Fuse<TCity>,
  city: string,
  country?: string,
): Promise<[SendMessageError, null] | [null, TCityMatch]> => {
  const query = db.cities
    .filter((c) => {
      const cityCondition = c.city.toLowerCase() === city.toLowerCase().trim();
      if (!country) return cityCondition;
      const countryCondition =
        c.iso2 === country ||
        c.iso3 === country ||
        c.country.toLowerCase() === country.toLowerCase().trim();
      return cityCondition && countryCondition;
    })
    .toArray();
  const [resultError, result] = await withCatch(query);

  if (resultError) {
    return [new SendMessageError(resultError.message, "CITY_SEARCH_DB"), null];
  }

  let match: TCityMatch = { kind: "unknown" };

  if (result.length > 0) {
    match =
      result.length > 1
        ? { kind: "suggest", options: result.slice(0, 5) }
        : { kind: "exact", city: result[0] };
    return [null, match];
  }

  const options = fuse.search(city).map((c) => c.item);
  if (options.length > 0) {
    match = { kind: "suggest", options: options.slice(0, 5) };
  }
  return [null, match];
};

export const handleRouter = async (
  liteRt: LiteRtLM,
  question: string,
  signal?: AbortSignal,
): Promise<[SendMessageError, null] | [null, TRoute & { count: number }]> => {
  const conversation = liteRt.startConversation({
    preface: { messages: [{ role: "assistant", content: ROUTER_INSTRUCTIONS }] },
    sessionConfig: { maxOutputTokens: 1024 },
  });
  const [routerError, router] = await withCatch(conversation);
  if (routerError) {
    return [new SendMessageError(routerError.message, "ROUTER_START"), null];
  }

  const [responseError, response] = await withCatch(
    router.sendMessage({ role: "user", content: question }, signal),
  );
  if (responseError) {
    if (signal?.aborted) await withCatch(router.delete());
    return [
      new SendMessageError(
        responseError.message,
        signal?.aborted ? "ROUTER_ABORTED" : "ROUTER_RESPONSE",
      ),
      null,
    ];
  }

  const count = await router.getTokenCount();

  const [deleteError] = await withCatch(router.delete());
  if (deleteError) {
    return [new SendMessageError(deleteError.message, "ROUTER_DELETE"), null];
  }

  const text =
    Array.isArray(response.content) && response.content[0].type === "text"
      ? response.content[0].text
      : response.content?.toString() || "";
  return [null, { ...parseRoute(text), count }];
};

export const handleAnswer = async (
  conversation: LiteRtConversation,
  content: string,
  onChange: (value: string) => void,
  signal?: AbortSignal,
) => {
  return handleMessageStreaming(conversation, { content, role: "user" }, onChange, signal);
};

export const handleAssitantAnswer = async (
  conversation: LiteRtConversation,
  content: string,
  onChange: (value: string) => void,
  signal?: AbortSignal,
) => {
  return handleMessageStreaming(conversation, { content, role: "assistant" }, onChange, signal);
};

export const handleConversationResult = async (
  stage: TChatStage,
  conversation: LiteRtConversation,
): Promise<TConversationResult> => {
  const [count, benchmark] = await Promise.all([
    conversation.getTokenCount(),
    conversation.getBenchmarkInfo(),
  ]);
  return {
    stage,
    count,
    benchmark: {
      decodeSpeed: benchmark.lastDecodeTokensPerSecond,
      timeToFirstToken: benchmark.timeToFirstTokenInSecond,
      prefillSpeed: benchmark.lastPrefillTokensPerSecond,
    },
  };
};

const handleMessageStreaming = async (
  conversation: LiteRtConversation,
  message: MessageLike,
  onChange: (value: string) => void,
  signal?: AbortSignal,
) => {
  let answer = "";
  for await (const chunk of conversation.sendMessageStreaming(message, signal)) {
    answer = answer + textOf(chunk);
    if (signal) signal.throwIfAborted();
    onChange(answer);
  }
};
