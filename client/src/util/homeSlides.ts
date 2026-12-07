// The photos in the Home page carousel.

export const MIN_SLIDES = 3; // fewer leaves gaps in the carousel

export const EVENT_PAGE_KEYS = [
  "A Night Out in Hongdae",
  "A Few Days Away",
  "Sunset and Chill",
];

// The photos in the carousel, once an admin has added or removed some.
export const parseSlideKeys = (content: unknown): string[] => {
  try {
    const parsed: unknown = JSON.parse(String(content));
    if (Array.isArray(parsed)) {
      const keys = parsed.filter((key) => typeof key === "string" && key);
      if (keys.length >= MIN_SLIDES) return keys as string[];
    }
  } catch {
    // Fall back to the original three.
  }
  return EVENT_PAGE_KEYS;
};
