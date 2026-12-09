import type { Message } from "@litert-lm/core";
import SendIcon from "@mui/icons-material/Send";
import {
  Box,
  Button,
  FormControl,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemText,
  OutlinedInput,
  Stack,
  Typography,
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

const ChatContainerList = () => {
  const history = useAtomValue(historyAtom);

  return (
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
  );
};

const ChatIntro = () => {
  return (
    <Stack sx={{ gap: 1 }}>
      <Typography variant="body1" sx={{ textWrap: "balance", textAlign: "center" }}>
        Hi! I'm your assistant. I can chat about most topics, and I can also check the weather
        forecast for any city.
      </Typography>
      <Stack sx={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2 }}>
        <Button variant="text" size="small">
          Weather in London
        </Button>
        <Button variant="text" size="small">
          Forecast for Paris this week
        </Button>
      </Stack>
    </Stack>
  );
};

const hasHistoryAtom = atom((get) => get(historyAtom).length > 0);

const ChatContainer = () => {
  const hasHistory = useAtomValue(hasHistoryAtom);

  return (
    <Stack sx={{ mx: 1, my: 2 }}>
      <Box sx={{ position: "relative", width: "100%", minHeight: "6rem" }}>
        <Box
          sx={(theme) => ({
            position: "absolute",
            opacity: +!hasHistory,
            top: hasHistory ? "-.5rem" : "0",
            transition: theme.transitions.create(["opacity"], {
              duration: theme.transitions.duration.leavingScreen,
            }),
          })}
        >
          <ChatIntro />
        </Box>
        <Box
          sx={(theme) => ({
            opacity: +hasHistory,
            transform: hasHistory ? "translate(0, 0rem)" : "translate(0, 0)",
            display: hasHistory ? "block" : "none",
            transition: "opacity, display, transform",
            transitionDuration: `${theme.transitions.duration.leavingScreen}ms`,
            transitionBehavior: "allow-discrete",
            transitionTimingFunction: theme.transitions.easing.easeInOut,

            ...(hasHistory && {
              "@starting-style": {
                opacity: 0,
                transform: "translate(0, 2rem)",
              },
            }),
          })}
        >
          <ChatContainerList />
        </Box>
      </Box>

      <Stack sx={{ marginBlockStart: 2 }}>
        <ChatQuestionInput />
      </Stack>
    </Stack>
  );
};

export default ChatContainer;
