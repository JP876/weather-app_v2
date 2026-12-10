import ChatIcon from "@mui/icons-material/Chat";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { useState } from "react";

import { activeConversationAtom, ensureLiteRtAtom } from "../../../atoms/litert";
import { fileExistsAtom, storageAtom } from "../../../atoms/opfs";
import { MODEL_OPTIONS } from "../../../consts";
import useModal from "../../../hooks/useModal";
import { TOOL_INSTRUCTIONS } from "./consts";

const model = MODEL_OPTIONS[1];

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
            { model: file, benchmarkEnabled: true, mainExecutorSettings: { maxNumTokens: 2048 } },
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
      setTimeout(() => {
        openModal("chat");
      }, 500);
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
