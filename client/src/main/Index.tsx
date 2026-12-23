import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "../style/common.css";
import { startSiteColours } from "../theme/siteColours.ts";
import { startSiteFonts } from "../theme/siteFonts.ts";
import { loadSiteImages } from "../api/imageApi.ts";
import { loadTestClock } from "../api/clockApi.ts";

startSiteColours();
startSiteFonts();
// Ask for every logo and photo link now, while the page is still starting.
void loadSiteImages();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// The site's test clock is checked in the background. The page only reloads
// if the clock is on, off or changed since this browser last looked.
void loadTestClock();
