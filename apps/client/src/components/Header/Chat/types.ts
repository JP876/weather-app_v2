import type { TCity } from "@weather-sphere/types";

export type TForecastArgs = {
  city: string;
  country?: string;
  days: number;
};

export type TForecastData = {
  city: string;
  country: string;
  days: { date: string; minC: number; maxC: number; description: string }[];
};

export type TChatStage = "idle" | "classify" | "weather" | "chat";
export type TChatStatus = "idle" | "loading" | "error";

export type TChatInfo = {
  stage: TChatStage | "cityInfo" | "weatherResponse" | "cityOptions" | "unknown";
  status: TChatStatus;
};

export type TConversationResult = {
  stage: TChatStage;
  count: number;
  benchmark?: {
    decodeSpeed: number;
    timeToFirstToken: number;
    prefillSpeed: number;
  };
};

export type TToolOutcome =
  | { type: "data"; data: TForecastData }
  | { type: "error"; message: string }
  | { type: "clarify"; question: string; options: string[] };

export type TChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  options?: TCity[];
  isOptionChecked?: boolean;
  loadingStatus?: "routing" | "fetching";
};

export type TRoute = { tool: "get_forecast"; args: TForecastArgs } | { tool: "none" };

export type TCityMatch =
  { kind: "exact"; city: TCity } | { kind: "suggest"; options: TCity[] } | { kind: "unknown" };

export type TSendMessageErrors =
  | "ROUTER_START"
  | "ROUTER_RESPONSE"
  | "ROUTER_DELETE"
  | "ROUTER_ABORTED"
  | "CITY_SEARCH_DB"
  | "FETCH_FORECAST";
