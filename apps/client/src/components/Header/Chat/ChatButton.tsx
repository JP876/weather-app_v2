import ChatIcon from "@mui/icons-material/Chat";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { getDefaultStore, useAtomValue, useSetAtom } from "jotai";

import { activeConversationAtom, ensureLiteRtAtom } from "../../../atoms/litert";
import { fileExistsAtom, storageAtom } from "../../../atoms/opfs";
import { MODEL_OPTIONS } from "../../../consts";
import useModal from "../../../hooks/useModal";
import { useState } from "react";

const model = MODEL_OPTIONS[1];

const TOOL_INSTRUCTIONS = `You are a helpful assistant. You can call one tool: get_weather(city: string, days: integer 1 or 7).
  If the user asks about weather or a forecast, reply with ONLY this JSON:
  {"tool":"get_forecast","args":{"city":"<city>","country":"<ISO 3166-1 alpha-2 or empty>","days":<1 or 7, default 1>}}
  Otherwise answer normally. Never invent weather data.`;

const ChatButton = () => {
  const [loading, setLoading] = useState(false);
  const { openModal } = useModal();

  const fileExists = useAtomValue(fileExistsAtom);
  const storage = useAtomValue(storageAtom, { store: getDefaultStore() });

  const ensureLiteRt = useSetAtom(ensureLiteRtAtom);
  const setActiveConversation = useSetAtom(activeConversationAtom);

  const exists = Object.values(fileExists).some(Boolean);

  const handleClick = async () => {
    const liteRt = ensureLiteRt();
    const controller = new AbortController();

    setLoading(true);

    try {
      if (!liteRt.isReady) {
        await storage.read(model.name, (file) => {
          return liteRt.create(
            { model: file, benchmarkEnabled: true },
            { signal: controller.signal },
          );
        });
      }
      if (controller.signal.aborted) {
        return;
      }

      const conversation = await liteRt.startConversation({
        preface: {
          messages: [{ role: "assistant", content: TOOL_INSTRUCTIONS }],
        },
      });
      if (controller.signal.aborted) {
        await conversation.delete();
        return;
      }

      setActiveConversation(conversation);
      openModal("chat");
    } catch (err) {
      if (!controller.signal.aborted) console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Tooltip arrow disableInteractive title={exists ? "Chat" : "Download model/s inside Settings"}>
      <span>
        <IconButton disabled={!exists} loading={loading} size="small" onClick={handleClick}>
          <ChatIcon />
        </IconButton>
      </span>
    </Tooltip>
  );
};

export default ChatButton;
