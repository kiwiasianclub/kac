import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "../style/common.css";
import { startSiteColours } from "../theme/siteColours.ts";
import { startSiteFonts } from "../theme/siteFonts.ts";
import { loadSiteImages } from "../api/imageApi.ts";

startSiteColours();
startSiteFonts();
// Ask for every logo and photo link now, while the page is still starting.
void loadSiteImages();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
