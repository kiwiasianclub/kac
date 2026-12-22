import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { getContent, updateContent } from "../api/contentApi";
import "../style/editable-title.css";

const CONTENT_ID = "what-we-do-text";

// Shown until an admin saves their own wording. Blank lines separate paragraphs.
const DEFAULT_TEXT = [
  "The Kiwi Asian Club is a group for everyone on and off campus! We have been one of the most active clubs on campus since 2001, hosting weekly social, cultural, sporting, and charity events throughout the university year.",
  "We aim to build lasting friendships and help you form meaningful connections and memories.",
  "With over 1000 members, we celebrate the cultural diversity of students in New Zealand, and people of all backgrounds are welcome to join. If you're a new member, don't worry! We hold team-based events for people to meet each other, and our friendly executive team is here to help you along the way.",
  "Keep yourself informed by visiting our LinkTree to sign up for events and connect with us on social media!",
].join("\n\n");

const toParagraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const paragraphClass = (ready: boolean) =>
  `py-1 font-alan-sans whitespace-pre-line transition-opacity duration-300 ${
    ready ? "opacity-100" : "opacity-0"
  }`;

export function WhatWeDoText() {
  const { role } = useAuth();
  // null until the saved wording has arrived, so the default never flashes.
  const [saved, setSaved] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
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

  const paragraphs = toParagraphs(text);

  return (
    <>
      {paragraphs.slice(0, 2).map((paragraph, index) => (
        <p key={index} className={paragraphClass(ready)}>
          {paragraph}
        </p>
      ))}
      {/* Later paragraphs only fit beside the picture on very wide screens. */}
      <div className="hidden 2xl:block">
        {paragraphs.slice(2).map((paragraph, index) => (
          <p key={index} className={paragraphClass(ready)}>
            {paragraph}
          </p>
        ))}
      </div>

      {role === "admin" && (
        <button
          type="button"
          className="editable-title__edit-btn self-start"
          onClick={openEditor}
          title="Edit text"
          aria-label="Edit What We Do text"
        >
          <Pencil size={13} />
        </button>
      )}

      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40 p-4">
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-2xl rounded-2xl border-2 border-yellow-light bg-[#faf3d1] p-6 shadow-[10px_10px] shadow-yellow-medium"
            >
              <h2 className="m-0 mb-2 text-xl font-bold text-blue-medium">
                Edit "What we do"
              </h2>
              <p className="mb-3 text-sm text-blue-medium">
                Only the first two paragraphs show on phones and most laptops.
              </p>
              <textarea
                aria-label="What We Do text"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setError(null);
                }}
                rows={12}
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
    </>
  );
}
