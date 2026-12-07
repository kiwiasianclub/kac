import { useRef, useState, type ChangeEvent } from "react";
import { ArrowUpDown, ImagePlus, Trash2 } from "lucide-react";
import { postImage } from "../api/imageApi";
import { shrinkPhoto } from "../util/shrinkPhoto";
import { MIN_SLIDES } from "../util/homeSlides";

export const MAX_SLIDES = 20;

interface Props {
  count: number;
  onAdded: (pageKeys: string[]) => Promise<void>;
  onRemove: () => Promise<void>;
  onReorder: () => void;
}

// Admin-only buttons for adding, removing and reordering carousel photos.
export default function RecentEventPhotoControls({
  count,
  onAdded,
  onRemove,
  onReorder,
}: Readonly<Props>) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const reason = (problem: unknown) =>
    // api/index.ts rejects with a plain string.
    typeof problem === "string" ? problem : "Something went wrong.";

  const add = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;

    const room = MAX_SLIDES - count;
    const chosen = files.slice(0, room);
    const added: string[] = [];
    const problems: string[] = [];
    setError("");

    // One at a time, so the server is not handling them all at once.
    for (const [index, file] of chosen.entries()) {
      setBusy(`Uploading ${index + 1} of ${chosen.length}...`);
      const pageKey = `recent-event-${Date.now().toString(36)}-${index}`;
      try {
        await postImage(await shrinkPhoto(file), pageKey);
        added.push(pageKey);
      } catch (problem) {
        problems.push(`${file.name}: ${reason(problem)}`);
      }
    }

    try {
      if (added.length) await onAdded(added);
    } catch (problem) {
      problems.push(reason(problem));
    }
    if (files.length > room) {
      problems.push(`The carousel holds ${MAX_SLIDES} photos.`);
    }
    setError(problems.join(" "));
    setBusy("");
  };

  const remove = async () => {
    if (!globalThis.confirm("Take the middle photo off the carousel?")) return;
    setError("");
    try {
      await onRemove();
    } catch (problem) {
      setError(reason(problem));
    }
  };

  const buttonClass =
    "w-auto! flex items-center gap-2 rounded-full bg-yellow-dark! px-4 py-2 " +
    "text-sm font-bold text-blue-medium cursor-pointer disabled:opacity-50";

  return (
    <div className="flex flex-col items-center gap-2 font-alan-sans lg:items-end">
      <div className="flex gap-2 lg:flex-col lg:items-end">
        <button
          type="button"
          className={buttonClass}
          disabled={Boolean(busy) || count >= MAX_SLIDES}
          onClick={() => input.current?.click()}
        >
          <ImagePlus size={16} />
          {busy || "Add photos"}
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={Boolean(busy) || count <= MIN_SLIDES}
          title={
            count <= MIN_SLIDES
              ? `The carousel needs at least ${MIN_SLIDES} photos`
              : undefined
          }
          onClick={remove}
        >
          <Trash2 size={16} />
          Remove middle photo
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={Boolean(busy) || count < 2}
          onClick={onReorder}
        >
          <ArrowUpDown size={16} />
          Reorder photos
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        hidden
        onChange={add}
      />
      {error && (
        <p role="alert" className="max-w-72 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
