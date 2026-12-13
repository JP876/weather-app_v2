export const MAX_TOKENS = 2048;

export const INITIALIZE_ERROR_MESSAGE =
  "The chat couldn't load on this device. Restarting the app may help.";
export const DEFAULT_ERROR_MESSAGE = "Something went wrong while starting the chat.";
export const RESPONSE_ERROR_MESSAGE =
  "Sorry, I couldn't finish that answer. Try asking again, or make your question shorter.";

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

export const CITIES_OPTIONS_INSTRUCTIONS = `
    The user asked about the weather in "{city}", but more than one place matches that name.
    These are the matching places, shown to the user as buttons:
    {options}

    Ask one short question asking which place they meant.
    Do not list the places again in your reply, because the buttons already show them.
    If the user later asks for other options, refer to the list above and say which places you can offer.
    Do not give a forecast.
    Reply in plain text in one or two sentences.
  `;
