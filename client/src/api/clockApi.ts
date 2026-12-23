import api from "./index";
import { applyTestClock, type ClockState } from "../util/siteClock";

/**
 * Reads the site's clock from the server. If it differs from what this page
 * started with (it was turned on, off or changed meanwhile), the page reloads
 * so everything on it uses the right time.
 */
export async function loadTestClock() {
  try {
    const res = await api.get("/auth/test-clock");
    if (applyTestClock(res.data?.offsetMs ? res.data : null)) {
      globalThis.location.reload();
    }
  } catch {
    // Keep what this browser saw last.
  }
}

// Admin only. The site's time becomes `target` for everyone, and keeps running.
export async function startTestClock(target: Date): Promise<ClockState> {
  const res = await api.post("/auth/test-clock", { target: target.getTime() });
  applyTestClock(res.data);
  return res.data;
}

// Admin only.
export async function stopTestClock() {
  await api.delete("/auth/test-clock");
  applyTestClock(null);
}
