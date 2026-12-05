import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil, Play } from "lucide-react";
import api from "../api";
import { updateContent } from "../api/contentApi";
import { useAuth } from "../auth/useAuth";
import "../style/instagram.css";

const CONTENT_ID = "instagram-feed-id";
const PROFILE_URL = "https://www.instagram.com/kiwiasianclub/";
// Matches the server: the Behold feed link, or just the ID at the end of it.
const FEED_LINK =
  /^(?:https:\/\/feeds\.behold\.so\/)?[A-Za-z0-9]{10,64}\/?$/;

interface Feed {
  feedId: string | null;
  posts: {
    id: string;
    link: string;
    image: string;
    alt: string;
    isVideo: boolean;
  }[];
}

export function InstagramSection() {
  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [feed, setFeed] = useState<Feed | null>(null);
  const [draft, setDraft] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api
        .get<Feed>("/instagram")
        .then(({ data }) => {
          setFeed({ feedId: data?.feedId ?? null, posts: data?.posts ?? [] });
        })
        .catch(() => setFeed({ feedId: null, posts: [] })),
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Visitors only see the section once there are posts to show.
  if (!feed || (!isAdmin && feed.posts.length === 0)) return null;

  const openEditor = () => {
    setDraft(feed.feedId ? `https://feeds.behold.so/${feed.feedId}` : "");
    setError(null);
    setIsOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const link = draft.trim();
    if (!FEED_LINK.test(link)) {
      setError("Paste the feed link that starts with https://feeds.behold.so/");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateContent(CONTENT_ID, link);
      await load();
      setIsOpen(false);
    } catch (err) {
      setError(
        typeof err === "string" ? err : "Failed to save. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="instagram bg-yellow-light">
      <h2 className="instagram__title uppercase font-monospace text-[1.8rem] lg:text-[2.6rem] font-medium">
        Our Instagram:
      </h2>

      {isAdmin && (
        <div className="instagram__admin">
          <button
            type="button"
            className="instagram__edit"
            onClick={openEditor}
          >
            <Pencil size={14} aria-hidden="true" />
            {feed.feedId ? "Change feed" : "Connect Instagram"}
          </button>
          {feed.posts.length === 0 && (
            <p>
              {feed.feedId
                ? "No posts could be loaded from this feed yet. Only admins see this."
                : "Only admins see this section until a feed is connected."}
            </p>
          )}
        </div>
      )}

      {feed.posts.length > 0 && (
        <ul className="instagram__grid">
          {feed.posts.map((post) => (
            <li key={post.id}>
              <a href={post.link} target="_blank" rel="noopener noreferrer">
                <img
                  src={post.image}
                  alt={post.alt}
                  loading="lazy"
                  decoding="async"
                />
                {post.isVideo && (
                  <Play className="instagram__play" aria-label="Video" />
                )}
              </a>
            </li>
          ))}
        </ul>
      )}

      <div className="instagram__follow text-xl">
        <a
          href={PROFILE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="button"
        >
          Follow @kiwiasianclub
        </a>
      </div>

      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-xl rounded-2xl border-2 border-yellow-light bg-[#faf3d1] p-6 shadow-[10px_10px] shadow-yellow-medium"
            >
              <h2 className="m-0 mb-2 text-xl font-bold text-blue-medium">
                Instagram feed
              </h2>
              <p className="mb-3 text-sm text-blue-medium">
                At behold.so, connect the club's Instagram, add a JSON feed and
                paste its link here.
              </p>
              <input
                type="text"
                aria-label="Behold feed link"
                placeholder="https://feeds.behold.so/..."
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError(null);
                }}
                autoFocus
                className="w-full rounded-lg border-2 border-yellow-dark bg-white p-3 text-base outline-none"
              />

              {error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              <div className="mt-4 flex items-center justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={saving}
                  className="w-auto! cursor-pointer text-blue-medium underline-offset-4 hover:underline disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="button w-auto! disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </section>
  );
}
