import SendIcon from "@mui/icons-material/Send";
import FormControl from "@mui/material/FormControl";
import IconButton, { type IconButtonProps } from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import OutlinedInput, { type OutlinedInputProps } from "@mui/material/OutlinedInput";
import { atom, getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { memo, useCallback, useEffect, useId, useRef, useState } from "react";

import { ContextFullError } from "../../../utils/LiteRtLm/errors";
import {
  chatInfoAtom,
  questionAtom,
  startActiveConversationAtom,
  updateLastHistoryMessageAtom,
} from "./atoms";
import { sendMessageAtom } from "./atoms/sendMessage";
import { DEFAULT_ERROR_MESSAGE, MAX_TOKENS, RESPONSE_ERROR_MESSAGE } from "./consts";

const QuestionInput = (props: OutlinedInputProps) => {
  const composerId = useId();

  const questionValue = useAtomValue(questionAtom);
  const { status } = useAtomValue(chatInfoAtom);

  return (
    <OutlinedInput
      id={`${composerId}-input`}
      type="text"
      value={questionValue}
      {...props}
      disabled={status === "loading" || props.disabled}
    />
  );
};

const isQuestionEmptyAtom = atom((get) => !get(questionAtom));

const QuestionActions = (props: IconButtonProps) => {
  const isEmpty = useAtomValue(isQuestionEmptyAtom);
  const { status } = useAtomValue(chatInfoAtom);

  return (
    <InputAdornment position="end">
      <IconButton
        size="small"
        color="primary"
        {...props}
        disabled={isEmpty || status === "loading" || props.disabled}
      >
        <SendIcon />
      </IconButton>
    </InputAdornment>
  );
};

const ChatQuestionInput = () => {
  const controllerRef = useRef(new AbortController());

  const setQuestion = useSetAtom(questionAtom);
  const questionRef = useRef("");

  const [loading, setLoading] = useState(false);

  const sendMessage = useSetAtom(sendMessageAtom);
  const startConversation = useSetAtom(startActiveConversationAtom, { store: getDefaultStore() });
  const updateLastMessage = useSetAtom(updateLastHistoryMessageAtom);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setQuestion(nextValue);
    questionRef.current = nextValue;
  };

  const sendUserMessage = useCallback(async () => {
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

  const handleSendMessage = useCallback(async () => {
    if (!questionRef.current || questionRef.current.trim() === "") {
      return;
    }
    setLoading(true);
    await sendUserMessage();
    setLoading(false);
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
      <QuestionInput
        onChange={handleChange}
        disabled={loading}
        endAdornment={<QuestionActions disabled={loading} onClick={handleSendMessage} />}
      />
    </FormControl>
  );
};

export default memo(ChatQuestionInput);
