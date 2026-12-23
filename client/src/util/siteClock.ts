// The test clock. An admin can make the whole site think it is another date
// and time, to try things like sign-ups opening or the December membership
// year. It is the same for every visitor and the server keeps it (see
// server/src/util/clock.ts); this browser reads it when the page starts.
const KEY = "kac-test-clock-v3";
const listeners = new Set<() => void>();

export type ClockState = { offsetMs: number; expiresAt: number };

const valid = (data: unknown): data is ClockState => {
  const state = data as ClockState | null;
  return (
    !!state &&
    Number.isSafeInteger(state.offsetMs) &&
    state.offsetMs !== 0 &&
    Number.isFinite(state.expiresAt)
  );
};

// What this browser saw last, so the first page is already right.
function readCache(): ClockState | null {
  try {
    // Earlier versions kept the clock in the browser only.
    localStorage.removeItem("kac-test-clock");
    localStorage.removeItem("kac-test-clock-v2");
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return valid(data) ? data : null;
  } catch {
    return null;
  }
}

function remember(next: ClockState | null) {
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked; the clock is read again on every page load.
  }
}

let state: ClockState | null = readCache();

const offset = (): number =>
  state && state.expiresAt > Date.now() ? state.offsetMs : 0;

/** The time the site works from. Use this for dates that decide what a member can do. */
export const siteNowMs = (): number => Date.now() + offset();
export const siteNow = (): Date => new Date(siteNowMs());

export const testClockOn = (): boolean => offset() !== 0;
export const testClockExpiresAt = (): number | null =>
  testClockOn() && state ? state.expiresAt : null;

export const onTestClockChange = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Takes what the server says the clock is. Returns true if that changed what this page was using. */
export function applyTestClock(next: ClockState | null): boolean {
  const before = offset();
  state = valid(next) ? next : null;
  remember(state);
  listeners.forEach((listener) => listener());
  return offset() !== before;
}

export const formatSiteTime = (date: Date): string =>
  date.toLocaleString("en-NZ", {
    timeZone: "Pacific/Auckland",
    dateStyle: "full",
    timeStyle: "short",
  });
