import { atom } from "jotai";

import LiteRtLM from "../../utils/LiteRtLm";
import type LiteRtConversation from "../../utils/LiteRtLm/Conversation";

export const liteRtLmAtom = atom(() => new LiteRtLM());
export const activeConversationAtom = atom<LiteRtConversation | null>(null);
