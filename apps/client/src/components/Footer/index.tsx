import AttributionIcon from "@mui/icons-material/Attribution";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { lazy, memo, Suspense, useState } from "react";

import { FooterContainer } from "./styledComps";

const AttributionModal = lazy(() => import("./AttributionModal"));

const FooterMain = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <FooterContainer component="footer" onlyTopShadow>
        <Button
          startIcon={<AttributionIcon />}
          size="small"
          variant="outlined"
          onClick={() => setOpen(true)}
        >
          Attributions
        </Button>
        <Typography variant="body1">Developed by Josip Popović</Typography>
      </FooterContainer>

      <Suspense fallback={null}>
        <AttributionModal open={open} onClose={() => setOpen(false)} />
      </Suspense>
    </>
  );
};

export default memo(FooterMain);
