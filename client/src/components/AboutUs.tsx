import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { getContent, updateContent } from "../api/contentApi";
import { peekData } from "../api/earlyData";
import { ImageBlock } from "./image_block/ImageBlock";
import { TitleMascot } from "./TitleMascot";
import kacoSilhouette from "../images/kaco-silhouette.png";
import "../style/editable-title.css";
import "../style/about-us.css";

const CONTENT_ID = "about-us-text";

// Shown until an admin saves their own wording. Blank lines separate paragraphs.
const DEFAULT_TEXT = [
  "The Kiwi Asian Club is a group for everyone on and off campus! We have been one of the most active clubs on campus since 2001, hosting weekly social, cultural, sporting, and charity events throughout the university year.",
  "We aim to build lasting friendships and help you form meaningful connections and memories.",
].join("\n\n");

const toParagraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const AboutUs = () => {
  const { role } = useAuth();
  // null until the saved wording has arrived, so the default never flashes.
  // What this browser saw last time shows at once; the saved wording replaces
  // it if it has changed.
  const [saved, setSaved] = useState<string | null>(
    () =>
      peekData<{ content?: string }>(`/contents/${CONTENT_ID}`)?.content ?? null
  );
  const [ready, setReady] = useState(() => saved !== null);
  const text = saved ?? DEFAULT_TEXT;
  const [draft, setDraft] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getContent(CONTENT_ID)
      .then((data) => {
        if (active && typeof data?.content === "string") {
          setSaved(data.content);
        }
      })
      .catch(() => {
        // Nothing saved yet, so keep the default wording.
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const openEditor = () => {
    setDraft(text);
    setError(null);
    setIsOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextText = draft.trim();
    if (!nextText) {
      setError("The text can't be empty.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await updateContent(CONTENT_ID, nextText);
      setSaved(nextText);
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
    <section className="about-us" aria-label="About us">
      <div className="about-hero">
        <div className="about-hero__bg">
          <ImageBlock
            pageKey="about-us"
            alt="Kiwi Asian Club"
            fallbackSrc={kacoSilhouette}
            editable={true}
          />
        </div>

        <div className="about-hero__inner">
          <div className="about-hero__copy">
            <h1 className="about-hero__title">
              About <span>Us</span>
            </h1>

            <div
              className={`about-hero__text font-alan-sans${ready ? " about-us__text--ready" : ""}`}
            >
              {toParagraphs(text).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}

              {role === "admin" && (
                <button
                  type="button"
                  className="editable-title__edit-btn self-start"
                  onClick={openEditor}
                  title="Edit text"
                  aria-label="Edit About Us text"
                >
                  <Pencil size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="about-hero__mascot">
            <TitleMascot name="about-us" />
          </div>
        </div>

        <svg
          className="about-hero__wave"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 80V40C240 0 480 0 720 28s480 40 720 4v48H0Z" />
        </svg>
      </div>

      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-2xl rounded-2xl border-2 border-yellow-light bg-[#faf3d1] p-6 shadow-[10px_10px] shadow-yellow-medium"
            >
              <h2 className="m-0 mb-2 text-xl font-bold text-blue-medium">
                Edit "About us"
              </h2>
              <textarea
                aria-label="About us text"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError(null);
                }}
                rows={10}
                maxLength={2000}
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
};

export default AboutUs;
