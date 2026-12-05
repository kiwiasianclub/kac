// Applies the colours chosen in the admin dashboard to the page.
import { getContent, updateContent } from "../api/contentApi";
import { colourCss, parseColours, type Colours } from "./colourSettings";

const CONTENT_ID = "site-colours";
// Remembered in the browser so the page does not flash the old colours first.
const CACHE_KEY = "kac-site-colours";
export const PREVIEW_MESSAGE = "kac-colour-preview";

let saved: Colours = readCache();
// Unsaved colours, sent by the admin editor to its preview window.
let preview: Colours | null = null;

function readCache(): Colours {
  try {
    return parseColours(localStorage.getItem(CACHE_KEY));
  } catch {
    return {};
  }
}

function remember(colours: Colours) {
  saved = colours;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(colours));
  } catch {
    // Storage can be blocked; the colours still load from the server.
  }
}

function apply() {
  let style = document.getElementById("site-colours");
  if (!style) {
    style = document.createElement("style");
    style.id = "site-colours";
  }
  // Must come before every other stylesheet; see colourCss.
  if (document.head.firstElementChild !== style) document.head.prepend(style);
  style.textContent = colourCss(preview ?? saved);
}

/** The colours everyone currently sees. Rejects if they cannot be read. */
export async function loadColours(): Promise<Colours> {
  try {
    const data = await getContent(CONTENT_ID);
    remember(parseColours(data?.content));
  } catch (error) {
    // "Content not found" just means nobody has changed any colours.
    if (!/not found/i.test(String(error))) throw error;
    remember({});
  }
  apply();
  return saved;
}

export async function saveColours(colours: Colours) {
  await updateContent(CONTENT_ID, JSON.stringify(colours));
  remember(colours);
  apply();
}

export function startSiteColours() {
  apply();
  loadColours().catch(() => {
    // Keep whatever this browser saw last.
  });

  globalThis.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== globalThis.location.origin) return;
    if (event.data?.type !== PREVIEW_MESSAGE) return;
    preview = parseColours(event.data.colours);
    apply();
  });
}
