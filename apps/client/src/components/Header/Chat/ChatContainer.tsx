import { Box, Button, List, ListItem, ListItemText, Stack, Typography } from "@mui/material";
import { atom, useAtomValue, useSetAtom } from "jotai";

import { historyAtom, updateLastHistoryMessageAtom } from "./atoms";
import { sendMessageAtom } from "./atoms/sendMessage";
import ChatQuestionInput from "./ChatQuestionInput";
import { RESPONSE_ERROR_MESSAGE } from "./consts";

const ChatContainerList = () => {
  const history = useAtomValue(historyAtom);

  const sendMessage = useSetAtom(sendMessageAtom);
  const updateLastMessage = useSetAtom(updateLastHistoryMessageAtom);

  const handleSendMessage = async (cityData: { city: string; country: string }) => {
    const [error] = await sendMessage(`${cityData.city}, ${cityData.country}`, {
      containerEl: document.getElementById("chat-list-container"),
      cityData: cityData,
    });

    if (error) {
      updateLastMessage({ content: RESPONSE_ERROR_MESSAGE });
      return;
    }
  };

  return (
    <List
      id="chat-list-container"
      disablePadding
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: theme.spacing(2),
        maxHeight: "60vh",
        overflowY: "auto",
        scrollbarWidth: "thin",
        scrollbarColor: `${theme.palette.primary.light} transparent`,
        scrollBehavior: "smooth",
      })}
      dense
    >
      {history.map((message) => (
        <ListItem
          disablePadding
          key={message.id}
          sx={(theme) => ({
            display: "flex",
            flexDirection: "column",
            alignItems: "start",
            gap: theme.spacing(1),
            border: `1px solid ${theme.palette.text.disabled}`,
            paddingInline: theme.spacing(2),
            paddingBlock: theme.spacing(1),
            margin: 0,
            borderRadius: theme.spacing(0.5),
            ...(message.role === "user" && {
              backgroundColor: theme.alpha(theme.palette.primary.main, 0.1),
            }),
          })}
        >
          <ListItemText
            sx={{ whiteSpace: "pre-wrap", textWrap: "pretty" }}
            primary={message.content}
          />
          {message.options ? (
            <Stack sx={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
              {message.options.map((option) => (
                <Button
                  key={option.id}
                  size="small"
                  disabled={message.isOptionChecked}
                  onClick={() => handleSendMessage({ city: option.city, country: option.iso2 })}
                >{`${option.city}, ${option.iso2}`}</Button>
              ))}
            </Stack>
          ) : null}
        </ListItem>
      ))}
    </List>
  );
};

const ChatIntro = () => {
  const sendMessage = useSetAtom(sendMessageAtom);
  const updateLastMessage = useSetAtom(updateLastHistoryMessageAtom);

  const handleSendMessage = async (cityData: { city: string; country?: string }) => {
    const q = `What is weather forecast for ${cityData.city}${cityData.country ? `, ${cityData.country}` : ""}?`;
    const [error] = await sendMessage(q, {
      containerEl: document.getElementById("chat-list-container"),
      cityData: cityData,
    });

    if (error) {
      updateLastMessage({ content: RESPONSE_ERROR_MESSAGE });
      return;
    }
  };

  return (
    <Stack sx={{ gap: 1 }}>
      <Typography variant="body1" sx={{ textWrap: "balance", textAlign: "center" }}>
        Hi! I'm your assistant. I can chat about most topics, and I can also check the weather
        forecast for any city.
      </Typography>
      <Stack sx={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 2 }}>
        <Button
          variant="text"
          size="small"
          onClick={() => handleSendMessage({ city: "London", country: "GB" })}
        >
          Weather in London
        </Button>
        <Button
          variant="text"
          size="small"
          onClick={() => handleSendMessage({ city: "Paris", country: "FR" })}
        >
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
            transform: "translate(0, 0)",
            display: hasHistory ? "block" : "none",
            transition: "opacity, display, transform",
            transitionDuration: `${theme.transitions.duration.leavingScreen}ms`,
            transitionBehavior: "allow-discrete",
            transitionTimingFunction: theme.transitions.easing.easeInOut,

            ...(hasHistory && {
              "@starting-style": {
                opacity: 0,
                transform: "translate(0, 1rem)",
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
