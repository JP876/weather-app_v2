export const TOOL_INSTRUCTIONS = `You are a helpful assistant. You have option to call: get_weather(city: string, days: integer 1 or 7).
  If the user asks about weather or a forecast, reply with ONLY this JSON:
  {"tool":"get_forecast","args":{"city":"<city>","country":"<ISO 3166-1 alpha-2 or empty>","days":<1 or 7, default 1>}}
  Otherwise answer normally in plan text. Never invent weather data. Never mix JSON and text in the same reply.`;

export const ROUTER_INSTRUCTIONS = `You are a helpful assistant.

  When the user asks about weather or a forecast, reply with ONLY one line of JSON and nothing else, in exactly this shape:
  {"tool":"get_forecast","args":{"city":"<city name>","country":"<ISO 3166-1 alpha-2 code, or empty string if unknown>","days":<integer from 1 to 5, default 1>}}

  Examples:
  User: What's the weather in London this week?
  Reply: {"tool":"get_forecast","args":{"city":"London","country":"GB","days":5}}

  User: Will it rain in Paris tomorrow?
  Reply: {"tool":"get_forecast","args":{"city":"Paris","country":"FR","days":1}}

  For every other message, return {"tool": "none"}`;

export const DEFAULT_SEND_MESSAGE_ERROR = "Something went wrong while processing request";
