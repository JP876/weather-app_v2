import { withCatch } from "@weather-sphere/utils";
import { format } from "date-fns";
import { atom } from "jotai";

import { citiesFuseAtom } from "../../../../atoms";
import { activeConversationAtom, liteRtLmAtom } from "../../../../atoms/litert";
import { DEFAULT_SEND_MESSAGE_ERROR } from "../consts";
import type { TChatMessage, TConversationResult, TRoute } from "../types";
import {
  handleAnswer,
  handleConversationResult,
  handleFetchCity,
  handleRouter,
  matchCity,
  SendMessageError,
  toolResultPromptWithSummary,
} from "../utils";

export const questionsAtom = atom("");
export const historyAtom = atom<TChatMessage[]>([]);

export const updateHistoryMessageByIdAtom = atom(
  null,
  (get, set, id: string, value: Partial<Omit<TChatMessage, "role" | "id">>) => {
    const previous = get(historyAtom);
    if (!previous.some((m) => m.id === id)) {
      console.warn(`Message with id ${id} not found`);
      return;
    }
    set(
      historyAtom,
      previous.map((m) => (m.id === id ? { ...m, ...value } : m)),
    );
  },
);

type TSendMessageAtomOptions = {
  containerEl?: HTMLElement | null;
  question?: string;
  cityData?: { city: string; country?: string };
};

export const sendMessageAtom = atom(
  null,
  async (
    get,
    set,
    value: TSendMessageAtomOptions = {},
  ): Promise<[Error | SendMessageError, null] | [null, TConversationResult]> => {
    const { cityData, containerEl, question = get(questionsAtom) } = value;

    const conversation = get(activeConversationAtom);
    const liteRt = get(liteRtLmAtom);
    const fuse = get(citiesFuseAtom);

    if (!liteRt) return [new Error("LiteRt-LM engine not found"), null];
    if (!conversation) return [new Error("Active conversation not found"), null];
    if (!fuse) return [new Error("Cities fuse not found"), null];

    const assistantId = crypto.randomUUID();

    set(historyAtom, (prev) => [
      ...prev.map((value) => (value.options ? { ...value, isOptionChecked: true } : value)),
      { id: crypto.randomUUID(), role: "user", content: question },
      { id: assistantId, role: "assistant", content: "Thinking ..." },
    ]);
    set(questionsAtom, "");

    const updateLastMessage = (
      value: string,
      rest?: Omit<TChatMessage, "content" | "role" | "id">,
    ) => {
      set(updateHistoryMessageByIdAtom, assistantId, { content: value, ...rest });
      if (containerEl) containerEl.scrollTop = containerEl.scrollHeight;
    };

    let routerResponse: TRoute | null = null;

    if (!cityData) {
      const [routerError, routerResult] = await handleRouter(liteRt, question);
      if (routerError) {
        updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
        return [routerError, null];
      }
      routerResponse = routerResult;
    }

    if (routerResponse?.tool === "none") {
      const [error] = await withCatch(handleAnswer(conversation, question, updateLastMessage));
      if (error) {
        updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
        return [error, null];
      }
      return [null, await handleConversationResult("chat", conversation)];
    }

    const cityReq = cityData?.city || routerResponse?.args.city;
    const countryReq = cityData?.country || routerResponse?.args.country;

    if (!cityReq) {
      updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
      return [new Error("Requested city not found"), null];
    }

    const [cityInfoError, cityInfo] = await matchCity(fuse, cityReq, countryReq);

    if (cityInfoError) {
      updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
      return [cityInfoError, null];
    }

    switch (cityInfo.kind) {
      case "exact": {
        updateLastMessage("Fetching weather forecast ...");

        const { lat, lng, country, city } = cityInfo.city;
        const [fetchError, forecastData] = await handleFetchCity(lat.toString(), lng.toString());

        if (fetchError) {
          updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
          return [new Error(fetchError.message || "Fetch error"), null];
        }

        const prompt = toolResultPromptWithSummary(question, {
          city,
          country,
          data: forecastData.daily.map((d) => ({
            morningTemperature: `${d.temp.morn.toFixed(1)}\u00B0C`,
            nightTemperature: `${d.temp.night.toFixed(1)}\u00B0C`,
            rain: `${Math.round(d.pop * 100)}%`,
            time: format(new Date(d.dt * 1000), "dd/MM/yy"),
          })),
        });

        const [error] = await withCatch(handleAnswer(conversation, prompt, updateLastMessage));
        if (error) {
          updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
          return [error, null];
        }
        return [null, await handleConversationResult("weather", conversation)];
      }
      case "suggest": {
        updateLastMessage("Multiple cities match that name. Which one did you mean?", {
          options: cityInfo.options,
          isOptionChecked: false,
        });
        return [null, await handleConversationResult("classify", conversation)];
      }
      case "unknown": {
        updateLastMessage(
          `I couldn't find that city, so the weather forecast isn't available right now. Please check the spelling or try searching again with the city name and, if helpful, the country.`,
        );
        return [null, await handleConversationResult("classify", conversation)];
      }
      default:
        return [new Error("Unreachable"), null];
    }
  },
);
