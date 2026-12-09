import type { Message } from "@litert-lm/core";

import type LiteRtLM from ".";

export function textOf(message: Message): string[] {
  const content = message.content;

  if (typeof content === "string") return content ? [content] : [];
  if (!Array.isArray(content)) return [];

  return content.flatMap((part) =>
    part.type === "text" && "text" in part && typeof part.text === "string" ? [part.text] : [],
  );
}

export async function completeOnce(liteRt: LiteRtLM, prompt: string): Promise<Message> {
  const conversation = await liteRt.startConversation();
  try {
    return await conversation.sendMessage(prompt);
  } finally {
    await conversation.delete();
  }
}
