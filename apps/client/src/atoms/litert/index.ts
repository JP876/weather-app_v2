import type { ConversationConfig, Engine } from "@litert-lm/core";
import { withCatch } from "@weather-sphere/utils";
import { atom } from "jotai";

import { MAX_TOKENS } from "../../components/Header/Chat/consts";
import LiteRtLM from "../../utils/LiteRtLm";
import type LiteRtConversation from "../../utils/LiteRtLm/Conversation";
import { storageAtom } from "../opfs";

export const liteRtLmAtom = atom<LiteRtLM | null>(null);
export const activeConversationAtom = atom<LiteRtConversation | null>(null);

/** Returns the live instance, replacing it if it was disposed. */
export const ensureLiteRtAtom = atom(null, (get, set): LiteRtLM => {
  const current = get(liteRtLmAtom);
  if (current && current.state !== "disposed") return current;

  const next = new LiteRtLM();
  set(liteRtLmAtom, next);
  return next;
});

/** Disposes the current instance and clears the atom. */
export const disposeLiteRtLmAtom = atom(null, async (get, set) => {
  const current = get(liteRtLmAtom);
  set(liteRtLmAtom, null);
  await current?.delete();
});

export const createEngineAtom = atom(
  null,
  async (
    get,
    _set,
    modelName: string,
    options?: { signal?: AbortSignal; maxTokens?: number },
  ): Promise<[Error, null] | [null, Engine]> => {
    const { signal, maxTokens = MAX_TOKENS } = options || {};

    const liteRt = get(liteRtLmAtom);
    if (!liteRt) return [new Error("LiteRt-LM instance not found"), null];

    const storage = get(storageAtom);
    const engineReq = storage.read(modelName, (file) => {
      return liteRt.create(
        {
          model: file,
          benchmarkEnabled: true,
          mainExecutorSettings: { maxNumTokens: maxTokens },
        },
        { signal: signal },
      );
    });
    const [engineError, engine] = await withCatch(engineReq);

    if (engineError) {
      return [engineError, null];
    }

    if (!engine || signal?.aborted) {
      if (engine) await engine.delete();
      return [new Error("Create conversation: request aborted"), null];
    }
    return [null, engine];
  },
);

export const startConversationAtom = atom(
  null,
  async (
    get,
    _set,
    config: ConversationConfig,
    options?: { signal?: AbortSignal },
  ): Promise<[Error, null] | [null, LiteRtConversation]> => {
    const { signal } = options || {};
    const liteRt = get(liteRtLmAtom);

    if (!liteRt) return [new Error("LiteRt-LM instance not found"), null];

    const startConversation = liteRt.startConversation(config);
    const [error, conversation] = await withCatch(startConversation);

    if (error) {
      return [error, null];
    }

    if (signal?.aborted) {
      await conversation.delete();
      return [new Error("Create conversation: request aborted"), null];
    }
    return [null, conversation];
  },
);
