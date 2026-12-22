// Remembers the last event page this browser saw, so coming back to it shows
// the photos straight away while fresh ones are fetched. Photo links last
// several days, so a couple of days old is safe to show.
const MAX_AGE = 2 * 24 * 60 * 60 * 1000;
const MAX_SIZE = 1_500_000;
const key = (id: string) => `kac-event-page:${id.toLowerCase()}`;

export function readEventCache<E, P>(
  id: string
): { event: E; photos: P[] } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key(id)) ?? "null");
    if (!saved || Date.now() - saved.at > MAX_AGE) return null;
    return { event: saved.event, photos: saved.photos };
  } catch {
    return null;
  }
}

export function writeEventCache(id: string, event: unknown, photos: unknown) {
  try {
    const text = JSON.stringify({ at: Date.now(), event, photos });
    if (text.length < MAX_SIZE) localStorage.setItem(key(id), text);
  } catch {
    // Storage can be full or switched off; the page works without it.
  }
}

export function clearEventCache(id: string) {
  try {
    localStorage.removeItem(key(id));
  } catch {
    // ignore
  }
}

// A new photo was saved, so any remembered event page is out of date.
export function clearAllEventCaches() {
  try {
    Object.keys(localStorage)
      .filter((name) => name.startsWith("kac-event-page:"))
      .forEach((name) => localStorage.removeItem(name));
  } catch {
    // ignore
  }
}
