import { atom } from "jotai";

import { activeConversationAtom, startConversationAtom } from "../../../../atoms/litert";
import type LiteRtConversation from "../../../../utils/LiteRtLm/Conversation";
import { TOOL_INSTRUCTIONS } from "../consts";
import type { TChatInfo, TChatMessage } from "../types";

export const questionAtom = atom("");
export const historyAtom = atom<TChatMessage[]>([]);
export const chatInfoAtom = atom<TChatInfo>({ status: "idle", stage: "idle" });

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
