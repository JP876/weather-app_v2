import { atom } from "jotai";

import LiteRtLM from "../../utils/LiteRtLm";
import type LiteRtConversation from "../../utils/LiteRtLm/Conversation";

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
