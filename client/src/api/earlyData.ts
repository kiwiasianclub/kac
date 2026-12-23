import api from "./index";

// Pages ask for the same few things as soon as they open. index.html starts
// those requests while the scripts are still downloading (window.__early), and
// this picks the answers up. Public data is also kept in this browser, so a
// page can show what it saw last time straight away while the fresh copy loads.

declare global {
  interface Window {
    __early?: Record<string, Promise<unknown>>;
  }
}

const PREFIX = "kac-data:";
// The same for everyone, so safe to keep for the next visit. Never anything
// that depends on who is signed in (events, members, tickets).
const keepable = (url: string) =>
  url === "/executives" ||
  url === "/sponsors" ||
  (url.startsWith("/contents/") && !url.includes("digital-card"));

const remember = (url: string, data: unknown) => {
  if (!keepable(url)) return;
  try {
    localStorage.setItem(PREFIX + url, JSON.stringify(data));
  } catch {
    // Storage can be full or blocked; the page just waits for the request.
  }
};

/** What this browser got last time for `url`, or undefined. */
export function peekData<T>(url: string): T | undefined {
  if (!keepable(url)) return undefined;
  try {
    const text = localStorage.getItem(PREFIX + url);
    return text === null ? undefined : (JSON.parse(text) as T);
  } catch {
    return undefined;
  }
}

/** GET `url`, using the request index.html already started if there is one. */
export async function getData<T = unknown>(url: string): Promise<T> {
  const early = window.__early?.[url];
  // Only in the first moments: after that a refresh must ask again.
  if (early && performance.now() < 5000) {
    try {
      const data = (await early) as T;
      remember(url, data);
      return data;
    } catch {
      // Fall through to the normal request, which reports the error properly.
    }
  }
  const res = await api.get(url);
  remember(url, res.data);
  return res.data as T;
}
