import { withCatch } from "@weather-sphere/utils";
import { format } from "date-fns";
import { atom, getDefaultStore } from "jotai";

import { citiesFuseAtom } from "../../../../atoms";
import {
  activeConversationAtom,
  liteRtLmAtom,
  startConversationAtom,
} from "../../../../atoms/litert";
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
import { TOOL_INSTRUCTIONS } from "../consts";
import type LiteRtConversation from "../../../../utils/LiteRtLm/Conversation";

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
      previous.map((m) => {
        return m.id === id ? { ...m, ...value } : m;
      }),
    );
  },
);

export const updateLastHistoryMessageAtom = atom(
  null,
  (get, set, value: Partial<Omit<TChatMessage, "role" | "id">>) => {
    const previous = get(historyAtom);
    if (previous.length === 0) {
      return;
    }
    set(
      historyAtom,
      previous.map((m, index) => {
        return index === previous.length - 1 ? { ...m, ...value } : m;
      }),
    );
  },
);

export const startActiveConversationAtom = atom(
  null,
  async (
    _get,
    set,
    value: { signal?: AbortSignal } = {},
  ): Promise<[Error, null] | [null, LiteRtConversation]> => {
    const [error, conversation] = await set(
      startConversationAtom,
      { preface: { messages: [{ role: "assistant", content: TOOL_INSTRUCTIONS }] } },
      { signal: value.signal },
    );
    if (error) {
      return [error, null];
    }

    set(activeConversationAtom, conversation);
    return [null, conversation];
  },
);

type TSendMessageAtomOptions = {
  signal?: AbortSignal;
  includeUserQuestion?: boolean;
  containerEl?: HTMLElement | null;
  cityData?: { city: string; country?: string };
};

export const sendMessageAtom = atom(
  null,
  async (
    _get,
    set,
    question: string,
    options: TSendMessageAtomOptions,
  ): Promise<[Error | SendMessageError, null] | [null, TConversationResult]> => {
    const { signal, cityData, containerEl, includeUserQuestion = true } = options || {};

    if (!question || question.trim() === "") {
      return [new Error("Question is required"), null];
    }

    const conversation = getDefaultStore().get(activeConversationAtom);
    const liteRt = getDefaultStore().get(liteRtLmAtom);
    const fuse = getDefaultStore().get(citiesFuseAtom);

    if (!liteRt) return [new Error("LiteRt-LM engine not found"), null];
    if (!conversation) return [new Error("Active conversation not found"), null];
    if (!fuse) return [new Error("Cities fuse not found"), null];

    const assistantId = crypto.randomUUID();

    set(historyAtom, (prev) => {
      const newValue: TChatMessage[] = [
        ...prev.map((value) => (value.options ? { ...value, isOptionChecked: true } : value)),
        { id: assistantId, role: "assistant", content: "Thinking ..." },
      ];
      if (includeUserQuestion) {
        newValue.splice(-1, 0, { id: crypto.randomUUID(), role: "user", content: question });
      }
      return newValue;
    });
    set(questionsAtom, "");

    if (containerEl) {
      setTimeout(() => (containerEl.scrollTop = containerEl.scrollHeight), 100);
    }

    const updateLastMessage = (
      value: string,
      rest?: Omit<TChatMessage, "content" | "role" | "id">,
    ) => {
      set(updateHistoryMessageByIdAtom, assistantId, { content: value, ...rest });
      if (containerEl) containerEl.scrollTop = containerEl.scrollHeight;
    };

    let routerResponse: (TRoute & { count: number }) | null = null;

    if (!cityData) {
      const [routerError, routerResult] = await handleRouter(liteRt, question, signal);
      if (routerError) {
        return [routerError, null];
      }
      routerResponse = routerResult;
    }

    if (routerResponse?.tool === "none") {
      const [error] = await withCatch(
        handleAnswer(conversation, question, updateLastMessage, signal),
      );
      if (error) {
        return [error, null];
      }
      const results = await handleConversationResult("chat", conversation);
      return [null, results];
    }

    const cityReq = cityData?.city || routerResponse?.args.city;
    const countryReq = cityData?.country || routerResponse?.args.country;

    if (!cityReq) {
      return [new Error("Requested city not found"), null];
    }

    const [cityInfoError, cityInfo] = await matchCity(fuse, cityReq, countryReq);

    if (cityInfoError) {
      return [cityInfoError, null];
    }

    switch (cityInfo.kind) {
      case "exact": {
        updateLastMessage("Fetching weather forecast ...");

        const { lat, lng, country, city } = cityInfo.city;
        const [fetchError, forecastData] = await handleFetchCity(
          lat.toString(),
          lng.toString(),
          signal,
        );

        if (fetchError) {
          return [new Error(fetchError.message || "Fetch error"), null];
        }

        const prompt = toolResultPromptWithSummary(question, {
          city,
          country,
          data: forecastData.daily.map((d) => ({
            morning: `${d.temp.morn.toFixed(1)}\u00B0C`,
            night: `${d.temp.night.toFixed(1)}\u00B0C`,
            rain: `${Math.round(d.pop * 100)}%`,
            time: format(new Date(d.dt * 1000), "E dd/MM/yy"),
          })),
        });

        const [error] = await withCatch(
          handleAnswer(conversation, prompt, updateLastMessage, signal),
        );
        if (error) {
          return [error, null];
        }

        const results = await handleConversationResult("weather", conversation);
        return [null, results];
      }
      case "suggest": {
        updateLastMessage("Multiple cities match that name. Which one did you mean?", {
          options: cityInfo.options,
          isOptionChecked: false,
        });
        const results = await handleConversationResult("classify", conversation);
        return [null, results];
      }
      case "unknown": {
        updateLastMessage(
          `I couldn't find that city, so the weather forecast isn't available right now. Please check the spelling or try searching again with the city name and, if helpful, the country.`,
        );
        const results = await handleConversationResult("classify", conversation);
        return [null, results];
      }
      default:
        return [new Error("Unreachable"), null];
    }
  },
);
