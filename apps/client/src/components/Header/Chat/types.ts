export type TChatStatusInfo =
  | { loading: false; error: null | Error; isAborted: boolean }
  | { loading: true; error: null; isAborted: boolean };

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

export type TToolOutcome =
  | { type: "data"; data: TForecastData }
  | { type: "error"; message: string }
  | { type: "clarify"; question: string; options: string[] };

export type TChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
};

export type TRoute = { tool: "get_forecast"; args: TForecastArgs } | { tool: "none" };
