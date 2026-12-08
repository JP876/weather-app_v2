import type { Message } from "@litert-lm/core";

export function textOf(message: Message): string[] {
  const content = message.content;

  if (typeof content === "string") return content ? [content] : [];
  if (!Array.isArray(content)) return [];

  return content.flatMap((part) =>
    part.type === "text" && "text" in part && typeof part.text === "string" ? [part.text] : [],
  );
}
