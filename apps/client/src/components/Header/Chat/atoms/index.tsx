import { withCatch } from "@weather-sphere/utils";
import { format } from "date-fns";
import { atom } from "jotai";

import { citiesFuseAtom } from "../../../../atoms";
import { activeConversationAtom, liteRtLmAtom } from "../../../../atoms/litert";
import { DEFAULT_SEND_MESSAGE_ERROR } from "../consts";
import type { TChatMessage, TRoute } from "../types";
import {
  handleAnswer,
  handleFetchCity,
  handleRouter,
  matchCity,
  toolResultPromptWithSummary,
} from "../utils";

export const questionsAtom = atom("");
export const historyAtom = atom<TChatMessage[]>([]);

type TSendMessageAtomOptions = {
  containerEl?: HTMLElement | null;
  question?: string;
  cityData?: { city: string; country?: string };
};

export const sendMessageAtom = atom(
  null,
  async (get, set, value: TSendMessageAtomOptions = {}): Promise<boolean> => {
    const { cityData, containerEl, question = get(questionsAtom) } = value;

    const conversation = get(activeConversationAtom);
    const liteRt = get(liteRtLmAtom);
    const fuse = get(citiesFuseAtom);

    if (!liteRt) throw new Error("LiteRt-LM engine not found");
    if (!conversation) throw new Error("Active conversation not found");
    if (!fuse) throw new Error("Cities fuse not found");

    set(historyAtom, (prev) => [
      ...prev.map((value) => (value.options ? { ...value, isOptionChecked: true } : value)),
      { id: crypto.randomUUID(), role: "user", content: question },
      { id: crypto.randomUUID(), role: "assistant", content: "Thinking ..." },
    ]);
    set(questionsAtom, "");

    const updateLastMessage = (
      value: string,
      rest?: Omit<TChatMessage, "content" | "role" | "id">,
    ) => {
      set(historyAtom, (prev) => {
        return prev.map((item, index) =>
          index === prev.length - 1 ? { ...item, content: value, ...rest } : item,
        );
      });
      if (containerEl) containerEl.scrollTop = containerEl.scrollHeight;
    };

    let routerResponse: TRoute | null = null;

    if (!cityData) {
      const [routerError, routerResult] = await handleRouter(liteRt, question);
      if (routerError) {
        updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
        throw routerError;
      }

      routerResponse = routerResult;
      const { tool } = routerResponse;

      if (tool === "none") {
        const [error] = await withCatch(handleAnswer(conversation, question, updateLastMessage));
        if (error) {
          updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
          throw error;
        }
        return true;
      }
    }

    let cityReq = cityData?.city || routerResponse?.args.city;
    let countryReq = cityData?.country || routerResponse?.args.country;

    if (!cityReq) {
      updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
      throw new Error("Requested city not found");
    }

    const [cityInfoError, cityInfo] = await matchCity(fuse, cityReq, countryReq);

    if (cityInfoError) {
      updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
      throw new Error(cityInfoError?.message || `City info not found for city: ${cityReq}`);
    }

    switch (cityInfo.kind) {
      case "exact": {
        const { lat, lng } = cityInfo.city;
        const [fetchError, forecastData] = await handleFetchCity(lat.toString(), lng.toString());

        if (fetchError) {
          updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
          throw new Error(fetchError.message || "Fetch error");
        }

        const prompt = toolResultPromptWithSummary({
          city: cityInfo.city.city,
          country: cityInfo.city.country,
          data: forecastData.daily.map((d) => ({
            morningTemperature: `${d.temp.morn.toFixed(1)}\u00B0C`,
            nightTemperature: `${d.temp.night.toFixed(1)}\u00B0C`,
            time: format(new Date(d.dt * 1000), "dd/MM/yy"),
          })),
        });

        const [error] = await withCatch(handleAnswer(conversation, prompt, updateLastMessage));
        if (error) {
          updateLastMessage(DEFAULT_SEND_MESSAGE_ERROR);
          throw error;
        }
        return true;
      }
      case "suggest": {
        updateLastMessage("Which place did you mean?", {
          options: cityInfo.options,
          isOptionChecked: false,
        });
        return true;
      }
      default:
        return true;
    }
  },
);
