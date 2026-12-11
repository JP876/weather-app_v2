import SendIcon from "@mui/icons-material/Send";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import OutlinedInput from "@mui/material/OutlinedInput";
import { getDefaultStore, useAtom, useSetAtom } from "jotai";
import { useCallback, useEffect, useId, useRef } from "react";

import { ContextFullError } from "../../../utils/LiteRtLm/errors";
import {
  questionsAtom,
  sendMessageAtom,
  startActiveConversationAtom,
  updateLastHistoryMessageAtom,
} from "./atoms";
import { DEFAULT_ERROR_MESSAGE, MAX_TOKENS, RESPONSE_ERROR_MESSAGE } from "./consts";

const ChatQuestionInput = () => {
  const composerId = useId();
  const controllerRef = useRef(new AbortController());

  const [question, setQuestion] = useAtom(questionsAtom);
  const questionRef = useRef("");

  const sendMessage = useSetAtom(sendMessageAtom);
  const startConversation = useSetAtom(startActiveConversationAtom, { store: getDefaultStore() });
  const updateLastMessage = useSetAtom(updateLastHistoryMessageAtom);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setQuestion(nextValue);
    questionRef.current = nextValue;
  };

  const handleSendMessage = useCallback(async () => {
    if (!questionRef.current || questionRef.current.trim() === "") {
      return;
    }

    controllerRef.current = new AbortController();

    const container = document.getElementById("chat-list-container");
    const [error, stats] = await sendMessage(questionRef.current, {
      containerEl: container,
      signal: controllerRef.current.signal,
    });

    if (error instanceof ContextFullError || (stats?.count ?? 0) >= MAX_TOKENS) {
      updateLastMessage({
        content: "Conversation limit reached. Starting a new session with your last message.",
      });

      const [createError] = await startConversation({ signal: controllerRef.current.signal });
      if (createError) {
        updateLastMessage({ content: DEFAULT_ERROR_MESSAGE });
        return;
      }

      const [sendError] = await sendMessage(questionRef.current, {
        containerEl: container,
        includeUserQuestion: false,
        signal: controllerRef.current.signal,
      });
      if (sendError) {
        updateLastMessage({ content: DEFAULT_ERROR_MESSAGE });
      }
      return;
    }

    if (error) {
      updateLastMessage({ content: RESPONSE_ERROR_MESSAGE });
      return;
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.code === "NumpadEnter" || event.code === "Enter") {
        handleSendMessage();
      }
    };

    document.addEventListener("keydown", handleKeydown, {
      signal: controller.signal,
    });
    return () => {
      controllerRef.current.abort();
      controller.abort();
    };
  }, []);

  return (
    <FormControl fullWidth size="small" variant="outlined">
      <OutlinedInput
        id={`${composerId}-input`}
        type="text"
        value={question}
        onChange={handleChange}
        endAdornment={
          <InputAdornment position="end">
            <IconButton
              disabled={!question}
              size="small"
              color="primary"
              onClick={handleSendMessage}
            >
              <SendIcon />
            </IconButton>
          </InputAdornment>
        }
      />
    </FormControl>
  );
};

export default ChatQuestionInput;
