import { useEffect, useState } from "react";
import { ImageOff, Pencil, Search } from "lucide-react";
import { getImageByTag, refreshImageByTag } from "../../api/imageApi";
import { UploadModal } from "../image_block/UploadModal";

type Slot = {
  tag: string;
  name: string;
  where: string;
};

// Images that sit in a fixed place on the site.
const SITE_SLOTS: Slot[] = [
  {
    tag: "logo",
    name: "KAC logo",
    where: "Header and footer",
  },
  {
    tag: "title",
    name: "Default mascot next to page titles",
    where: "Page headings without their own picture",
  },
  {
    tag: "home-mascot",
    name: "Home page mascot",
    where: "Home page, top",
  },
  {
    tag: "what-we-do",
    name: "What We Do picture",
    where: "Home page, What We Do",
  },
  {
    tag: "about-us",
    name: "About us picture",
    where: "About page, next to the About us text",
  },
  {
    tag: "mascot-bg",
    name: "Mascot background",
    where: "Home page and profile page",
  },
  {
    tag: "join-bg",
    name: "Join page background",
    where: "Join Us page. Uses the mascot background until you add one",
  },
  {
    tag: "membership-card",
    name: "Membership card picture",
    where: "Sponsors page",
  },
  {
    tag: "footer",
    name: "Footer picture",
    where: "Bottom of every page",
  },
];

type SavedImage = { signedUrl?: string | null; smallUrl?: string | null };

// about.css strips the width, background and border from every button, hence
// the "!" classes.
const BUTTON =
  "w-auto! inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold";

function Thumbnail({
  image,
}: Readonly<{ image: SavedImage | null | undefined }>) {
  const src = image?.smallUrl || image?.signedUrl;
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-slate-400">
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="h-full w-full object-contain"
        />
      ) : (
        <ImageOff aria-hidden="true" className="h-5 w-5" />
      )}
    </span>
  );
}

function SlotRow({
  slot,
  image,
  onReplace,
}: Readonly<{
  slot: Slot;
  image: SavedImage | null | undefined;
  onReplace: () => void;
}>) {
  const loaded = image !== undefined;
  const hasImage = Boolean(image?.signedUrl);

  return (
    <li className="flex items-center gap-4 px-4 py-3">
      <Thumbnail image={image} />
      <div className="min-w-0 flex-1">
        <p className="!m-0 !text-base font-semibold leading-tight text-slate-900">
          {slot.name}
        </p>
        <p className="!m-0 !mt-1 !text-sm leading-snug text-slate-500">
          {slot.where}
        </p>
        {loaded && !hasImage && (
          <p className="!m-0 !mt-1 !text-sm font-semibold text-amber-700">
            Nothing uploaded yet
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onReplace}
        className={`${BUTTON} bg-blue-medium! text-white! hover:bg-blue-medium/90!`}
      >
        <Pencil aria-hidden="true" className="h-4 w-4" />
        {hasImage ? "Replace" : "Upload"}
      </button>
    </li>
  );
}

export default function ImagesSection() {
  const [images, setImages] = useState<Record<string, SavedImage | null>>({});
  const [query, setQuery] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [editing, setEditing] = useState<Slot | null>(null);

  // Load the current picture for each slot.
  useEffect(() => {
    let cancelled = false;
    for (const { tag } of SITE_SLOTS) {
      getImageByTag(tag)
        .catch(() => null)
        .then((image: SavedImage | null) => {
          if (!cancelled)
            setImages((current) => ({ ...current, [tag]: image }));
        });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = async (tag: string) => {
    try {
      const image = await refreshImageByTag(tag);
      setImages((current) => ({ ...current, [tag]: image }));
    } catch {
      // The old picture stays until the page is reloaded.
    }
  };

  const needle = query.trim().toLowerCase();
  const shown = SITE_SLOTS.filter((slot) => {
    if (
      onlyMissing &&
      (images[slot.tag] === undefined || images[slot.tag]?.signedUrl)
    )
      return false;
    return (
      !needle || `${slot.name} ${slot.where}`.toLowerCase().includes(needle)
    );
  });

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <label className="relative min-w-56 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search images"
            aria-label="Search images"
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={onlyMissing}
            onChange={(event) => setOnlyMissing(event.target.checked)}
            className="h-4 w-4"
          />
          Only show missing
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-slate-600 shadow-sm">
          No images match.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          {shown.map((slot) => (
            <SlotRow
              key={slot.tag}
              slot={slot}
              image={images[slot.tag]}
              onReplace={() => setEditing(slot)}
            />
          ))}
        </ul>
      )}

      {editing && (
        <UploadModal
          title={`UPDATE: ${editing.name.toUpperCase()}`}
          tag={editing.tag}
          onClose={() => setEditing(null)}
          onSuccess={() => {
            const { tag } = editing;
            setEditing(null);
            void refresh(tag);
          }}
        />
      )}
    </section>
  );
}
