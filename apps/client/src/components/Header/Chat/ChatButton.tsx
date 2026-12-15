import ChatIcon from "@mui/icons-material/Chat";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { useAtomValue, useSetAtom } from "jotai";
import { useState } from "react";

import { createEngineAtom, ensureLiteRtAtom } from "../../../atoms/litert";
import { fileExistsAtom } from "../../../atoms/opfs";
import { MODEL_OPTIONS } from "../../../consts";
import useModal from "../../../hooks/useModal";
import { startActiveConversationAtom } from "./atoms";
import useSnackbar from "../../../hooks/useSnackbar";
import { INITIALIZE_ERROR_MESSAGE } from "./consts";
import { activeModelAtom } from "../../../atoms";

const ChatButton = () => {
  const [loading, setLoading] = useState(false);
  const { openModal } = useModal();
  const { openSnackbar } = useSnackbar();

  const fileExists = useAtomValue(fileExistsAtom);

  const ensureLiteRt = useSetAtom(ensureLiteRtAtom);
  const createConversation = useSetAtom(startActiveConversationAtom);
  const createEngine = useSetAtom(createEngineAtom);

  const exists = Object.values(fileExists).some(Boolean);
  const activeModel = useAtomValue(activeModelAtom);

  const disabled = !exists || !activeModel?.fullName;

  const handleClick = async () => {
    const model = MODEL_OPTIONS.find((m) => m.fullName === activeModel?.fullName);
    if (!model) return;

    ensureLiteRt();
    setLoading(true);

    const [engineError] = await createEngine(model.fullName);
    if (engineError) {
      openSnackbar({ severity: "error", message: INITIALIZE_ERROR_MESSAGE });
      setLoading(false);
      return;
    }

    const [conversationError] = await createConversation();
    if (conversationError) {
      openSnackbar({ severity: "error", message: INITIALIZE_ERROR_MESSAGE });
      setLoading(false);
      return;
    }

    setLoading(false);
    setTimeout(() => {
      openModal("chat");
    }, 500);
  };

  return (
    <Tooltip
      arrow
      disableInteractive
      title={!disabled ? "Chat" : "Download model/s inside Settings"}
    >
      <span>
        <IconButton disabled={disabled} loading={loading} size="small" onClick={handleClick}>
          <ChatIcon />
        </IconButton>
      </span>
    </Tooltip>
  );
};

export default ChatButton;
