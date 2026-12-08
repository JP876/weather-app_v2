import type { Message } from "@litert-lm/core";
import SendIcon from "@mui/icons-material/Send";
import {
  FormControl,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  OutlinedInput,
  Stack,
} from "@mui/material";
import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import { useId } from "react";

import { activeConversationAtom } from "../../../atoms/litert";
import { textOf } from "../../../utils/LiteRtLm/utils";

const questionsAtom = atom("");
const historyAtom = atom<Message[]>([]);

type TSendMessageAtomOptions = {
  containerEl?: HTMLElement | null;
};

const sendMessageAtom = atom(null, async (get, set, value: TSendMessageAtomOptions = {}) => {
  const activeConversation = get(activeConversationAtom);

  if (!activeConversation) return;

  const question = get(questionsAtom);
  set(historyAtom, (prev) => [
    ...prev,
    { role: "User", content: [{ text: question, type: "text" }] },
    { role: "assistant", content: [{ text: "", type: "text" }] },
  ]);
  set(questionsAtom, "");
  let answer = "";

  for await (const message of activeConversation.sendMessageStreaming({
    content: question,
    role: "User",
  })) {
    answer = answer + textOf(message);
    set(historyAtom, (prev) => {
      return prev.map((item, index) =>
        index === prev.length - 1 ? { ...item, content: [{ text: answer, type: "text" }] } : item,
      );
    });
    if (value.containerEl) {
      value.containerEl.scrollTop = value.containerEl.scrollHeight;
    }
  }
});

const ChatQuestionInput = () => {
  const composerId = useId();

  const activeConversation = useAtomValue(activeConversationAtom);
  const [question, setQuestion] = useAtom(questionsAtom);
  const sendMessage = useSetAtom(sendMessageAtom);

  const handleSendMessage = () => {
    sendMessage({ containerEl: document.getElementById("chat-list-container") });
  };

  return (
    <FormControl fullWidth size="small" variant="outlined">
      <OutlinedInput
        id={`${composerId}-input`}
        type="text"
        disabled={!activeConversation}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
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

const ChatContainer = () => {
  const history = useAtomValue(historyAtom);

  return (
    <Stack sx={{ mx: 1, my: 2 }}>
      <List
        id="chat-list-container"
        disablePadding
        sx={(theme) => ({
          gap: theme.spacing(2),
          maxHeight: "60vh",
          overflowY: "auto",
          scrollbarWidth: "thin",
          scrollbarColor: `${theme.palette.primary.light} transparent`,
          scrollBehavior: "smooth",
        })}
        dense
      >
        {history.map((message, index) => (
          <ListItem disablePadding key={index}>
            <ListItemText
              sx={(theme) => ({
                whiteSpace: "pre-wrap",
                textWrap: "pretty",
                border: `1px solid ${theme.palette.text.disabled}`,
                padding: theme.spacing(1.5),
                margin: 0,
                borderRadius: theme.spacing(0.5),
                ...(message.role === "User" && {
                  backgroundColor: theme.alpha(theme.palette.primary.main, 0.1),
                }),
                ...(index !== history.length - 1 && {
                  marginBottom: theme.spacing(2),
                }),
              })}
              primary={textOf(message)}
            />
          </ListItem>
        ))}
      </List>

      <Stack sx={{ gap: 1, marginBlockStart: 2 }}>
        <ChatQuestionInput />
      </Stack>
    </Stack>
  );
};

export default ChatContainer;
