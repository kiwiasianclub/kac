// Applies the fonts chosen in the admin dashboard to the page.
import { getContent, updateContent } from "../api/contentApi";
import { getCustomFonts } from "../api/fontApi";
import {
  customFontFaceCss,
  fontChoice,
  fontCss,
  fontStylesheet,
  parseFonts,
  setKnownCustomFonts,
  type Fonts,
} from "./fontSettings";

const CONTENT_ID = "site-fonts";
// Remembered in the browser so the page does not flash the old fonts first.
const CACHE_KEY = "kac-site-fonts";

let saved: Fonts = readCache();

function readCache(): Fonts {
  try {
    return parseFonts(localStorage.getItem(CACHE_KEY));
  } catch {
    return {};
  }
}

function remember(fonts: Fonts) {
  saved = fonts;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(fonts));
  } catch {
    // Storage can be blocked; the fonts still load from the server.
  }
}

// Downloads the font files for the chosen fonts (the three original fonts are
// already loaded by common.css).
function loadFiles(fonts: Fonts) {
  for (const name of new Set(Object.values(fonts))) {
    const choice = fontChoice(name);
    if (!choice) continue;
    const id = `site-font-${choice.slug}`;
    if (document.getElementById(id)) continue;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = fontStylesheet(choice);
    document.head.append(link);
  }
}

function setStyle(id: string, css: string) {
  let style = document.getElementById(id);
  if (!style) {
    style = document.createElement("style");
    style.id = id;
    document.head.append(style);
  }
  style.textContent = css;
}

/** Shows these fonts on this page. Nothing is saved. */
export function showFonts(fonts: Fonts) {
  loadFiles(fonts);
  setStyle("site-custom-fonts", customFontFaceCss(Object.values(fonts)));
  setStyle("site-fonts", fontCss(fonts));
}

/** Asks the server which uploaded fonts exist. Keeps the old list on failure. */
export async function refreshCustomFonts() {
  const list = await getCustomFonts();
  setKnownCustomFonts(list);
  return list;
}

/** The fonts everyone currently sees. Rejects if they cannot be read. */
export async function loadFonts(): Promise<Fonts> {
  // The list comes first so a saved choice of an uploaded font is recognised.
  await refreshCustomFonts().catch(() => {
    // Offline or the server is waking up: use the list from last time.
  });
  try {
    const data = await getContent(CONTENT_ID);
    remember(parseFonts(data?.content));
  } catch (error) {
    // "Content not found" just means nobody has changed any fonts.
    if (!/not found/i.test(String(error))) throw error;
    remember({});
  }
  showFonts(saved);
  return saved;
}

/** Fonts as last saved, without asking the server. */
export const savedFonts = () => saved;

export async function saveFonts(fonts: Fonts) {
  await updateContent(CONTENT_ID, JSON.stringify(fonts));
  remember(fonts);
  showFonts(fonts);
}

export function startSiteFonts() {
  showFonts(saved);
  loadFonts().catch(() => {
    // Keep whatever this browser saw last.
  });
}
