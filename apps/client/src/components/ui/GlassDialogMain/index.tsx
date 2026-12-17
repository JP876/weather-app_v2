import CloseIcon from "@mui/icons-material/Close";
import type { DialogProps } from "@mui/material";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Slide, { type SlideProps } from "@mui/material/Slide";
import Stack from "@mui/material/Stack";
import { atom, useAtomValue, useSetAtom } from "jotai";
import { forwardRef, useMemo } from "react";

import { closeModalAtom, modalAtom } from "../../../atoms";
import type { TModalNames } from "../../../atoms/types";
import { GlassDialog } from "../styledComps";

type TGlassDialogMainProps = {
  children: React.ReactNode;
  name: TModalNames;
  title: string;
  onClose?: (
    event: React.MouseEvent<HTMLButtonElement>,
    reason: "backdropClick" | "escapeKeyDown" | "buttonClick",
  ) => void;
  minWidth?: string;
} & Omit<DialogProps, "open" | "onClose">;

const SlideTransition = forwardRef((props: SlideProps, ref) => {
  return <Slide direction="down" ref={ref} {...props} />;
});

const GlassDialogMain = ({
  name,
  title,
  minWidth,
  onClose,
  children,
  ...rest
}: TGlassDialogMainProps) => {
  const isOpenAtom = useMemo(() => {
    return atom((get) => get(modalAtom)[name].open);
  }, []);

  const open = useAtomValue(isOpenAtom);
  const closeModal = useSetAtom(closeModalAtom);

  const handleClose = (
    event: React.MouseEvent<HTMLButtonElement>,
    reason: "backdropClick" | "escapeKeyDown" | "buttonClick",
  ) => {
    if (onClose) return onClose(event, reason);
    closeModal({ name });
  };

  return (
    <GlassDialog
      open={open}
      onClose={handleClose}
      {...rest}
      minWidth={minWidth || "48rem"}
      slots={{ transition: SlideTransition }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <DialogTitle>{title}</DialogTitle>
        <IconButton size="small" onClick={(e) => handleClose(e, "buttonClick")} sx={{ mr: 2 }}>
          <CloseIcon />
        </IconButton>
      </Stack>
      <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {children}
      </DialogContent>
    </GlassDialog>
  );
};

export default GlassDialogMain;
