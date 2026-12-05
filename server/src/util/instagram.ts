// The home page's Instagram grid. Instagram only shares posts through its API,
// so the club account is connected to Behold (behold.so), which gives out a JSON
// feed. The server keeps a copy so visitors don't each use up a Behold view:
// the free plan only allows 1,200 a month.
import { Content } from "../model/content";

export const FEED_ID_CONTENT_ID = "instagram-feed-id";
export const FEED_CACHE_CONTENT_ID = "instagram-feed-cache";

const REFRESH_MS = 1000 * 60 * 60 * 6;
const RETRY_MS = 1000 * 60 * 10;
const MAX_POSTS = 6;

export interface InstagramPost {
  id: string;
  link: string;
  image: string;
  alt: string;
  isVideo: boolean;
}

interface Saved {
  feedId: string;
  fetchedAt: number;
  posts: InstagramPost[];
}

// Accepts the feed link or just the ID at the end of it.
export const parseFeedId = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const match = value
    .trim()
    .match(/^(?:https:\/\/feeds\.behold\.so\/)?([A-Za-z0-9]{10,64})\/?$/);
  return match ? match[1] : null;
};

const isHttps = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("https://");

export const toPosts = (feed: any): InstagramPost[] => {
  const items: any[] = Array.isArray(feed) ? feed : (feed?.posts ?? []);
  const posts: InstagramPost[] = [];

  for (const item of items) {
    const isVideo = item?.mediaType === "VIDEO";
    const image = [
      item?.sizes?.medium?.mediaUrl,
      item?.sizes?.large?.mediaUrl,
      item?.thumbnailUrl,
      isVideo ? undefined : item?.mediaUrl,
    ].find(isHttps);
    const link = item?.permalink;

    if (!image || typeof link !== "string") continue;
    if (!link.startsWith("https://www.instagram.com/")) continue;

    const caption = String(item.prunedCaption || item.caption || "").trim();
    posts.push({
      id: String(item.id ?? link),
      link,
      image,
      alt: caption.slice(0, 140) || "Instagram post",
      isVideo,
    });
  }

  return posts.slice(0, MAX_POSTS);
};

const readSaved = async (feedId: string): Promise<Saved | null> => {
  const doc = await Content.findById(FEED_CACHE_CONTENT_ID).lean();
  if (!doc) return null;
  try {
    const saved = JSON.parse(doc.content) as Saved;
    return saved.feedId === feedId ? saved : null;
  } catch {
    return null;
  }
};

const refresh = async (feedId: string) => {
  const saved = await readSaved(feedId);
  if (saved && Date.now() - saved.fetchedAt < REFRESH_MS) {
    return { posts: saved.posts, until: saved.fetchedAt + REFRESH_MS };
  }

  try {
    const response = await fetch(`https://feeds.behold.so/${feedId}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Behold replied ${response.status}`);

    const next: Saved = {
      feedId,
      fetchedAt: Date.now(),
      posts: toPosts(await response.json()),
    };
    await Content.findByIdAndUpdate(
      FEED_CACHE_CONTENT_ID,
      { content: JSON.stringify(next) },
      { upsert: true }
    );
    return { posts: next.posts, until: next.fetchedAt + REFRESH_MS };
  } catch (err) {
    // Older posts are better than none. Try again shortly.
    console.error("Error loading Instagram feed:", err);
    return { posts: saved?.posts ?? [], until: Date.now() + RETRY_MS };
  }
};

let current: {
  feedId: string;
  until: number;
  result: ReturnType<typeof refresh>;
} | null = null;

export const loadInstagramPosts = async (feedId: string) => {
  if (!current || current.feedId !== feedId || Date.now() >= current.until) {
    // Shared by everyone who asks while the feed is still loading.
    const entry = { feedId, until: Infinity, result: refresh(feedId) };
    current = entry;
    entry.result.then(
      ({ until }) => (entry.until = until),
      () => (entry.until = 0)
    );
  }
  return (await current.result).posts;
};
