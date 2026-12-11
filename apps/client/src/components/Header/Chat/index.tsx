import CloseIcon from "@mui/icons-material/Close";
import {
  DialogContent,
  DialogTitle,
  IconButton,
  Slide,
  Stack,
  type SlideProps,
} from "@mui/material";
import { Provider, useAtomValue, useSetAtom } from "jotai";
import { forwardRef } from "react";

import { modalAtom } from "../../../atoms";
import { disposeLiteRtLmAtom } from "../../../atoms/litert";
import useModal from "../../../hooks/useModal";
import { GlassDialog } from "../../ui/styledComps";
import ChatContainer from "./ChatContainer";
import { ErrorBoundary } from "react-error-boundary";
import useSnackbar from "../../../hooks/useSnackbar";
import { INITIALIZE_ERROR_MESSAGE } from "./consts";

const SlideTransition = forwardRef((props: SlideProps, ref) => {
  return <Slide direction="down" ref={ref} {...props} />;
});

type TChatMainProps = { children: React.ReactNode };

const ChatDialog = ({ children }: TChatMainProps) => {
  const { open } = useAtomValue(modalAtom)["chat"];
  const { closeModal } = useModal();

  const dispose = useSetAtom(disposeLiteRtLmAtom);

  const handleClose = async () => {
    await dispose();
    closeModal("chat");
  };

  return (
    <GlassDialog
      open={open}
      onClose={handleClose}
      minWidth="48rem"
      slots={{ transition: SlideTransition }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <DialogTitle>Chat</DialogTitle>
        <IconButton size="small" onClick={handleClose} sx={{ mr: 2 }}>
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
  const { openSnackbar } = useSnackbar();

  const handleOnError = () => {
    openSnackbar({ severity: "error", message: INITIALIZE_ERROR_MESSAGE });
  };

  return (
    <ErrorBoundary fallbackRender={() => null} onError={handleOnError}>
      <ChatDialog>
        <Provider>
          <ChatContainer />
        </Provider>
      </ChatDialog>
    </ErrorBoundary>
  );
};

export default ChatMain;
