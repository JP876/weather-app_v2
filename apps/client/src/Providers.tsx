// import { flushSync } from "react-dom";
import { ThemeProvider } from "@mui/material";
import { Router } from "wouter";

import { theme } from "./theme";

// Bug on Firefox (blur flickering on city change)
// const aroundNav: AroundNavHandler = (navigate, to, options) => {
//     // Check if View Transitions API is supported
//     if (!document.startViewTransition || !options?.transition) {
//         navigate(to, options);
//         return;
//     }

//     document.startViewTransition(() => {
//         flushSync(() => {
//             navigate(to, options);
//         });
//     });
// };

const Providers = ({ children }: { children: React.ReactNode }) => {
  return (
    <Router>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </Router>
  );
};

export default Providers;
