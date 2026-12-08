import CloseIcon from "@mui/icons-material/Close";
import {
  DialogContent,
  DialogTitle,
  IconButton,
  Slide,
  Stack,
  type SlideProps,
} from "@mui/material";
import { useAtomValue } from "jotai";
import { forwardRef } from "react";

import { modalAtom } from "../../../atoms";
import useModal from "../../../hooks/useModal";
import { GlassDialog } from "../../ui/styledComps";
import ChatContainer from "./ChatContainer";
import ChatProvider from "./ChatProvider";

const SlideTransition = forwardRef((props: SlideProps, ref) => {
  return <Slide direction="down" ref={ref} {...props} />;
});

type TChatMainProps = { children: React.ReactNode };

const ChatDialog = ({ children }: TChatMainProps) => {
  const { open } = useAtomValue(modalAtom)["chat"];
  const { closeModal } = useModal();

  return (
    <GlassDialog
      open={open}
      onClose={() => closeModal("chat")}
      minWidth="48rem"
      slots={{ transition: SlideTransition }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <DialogTitle>Chat</DialogTitle>
        <IconButton size="small" onClick={() => closeModal("chat")} sx={{ mr: 2 }}>
          <CloseIcon />
        </IconButton>
      </Stack>
      <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {children}
      </DialogContent>
    </GlassDialog>
  );
};

const ChatMain = () => {
  return (
    <ChatDialog>
      <ChatProvider>
        <ChatContainer />
      </ChatProvider>
    </ChatDialog>
  );
};

export default ChatMain;
