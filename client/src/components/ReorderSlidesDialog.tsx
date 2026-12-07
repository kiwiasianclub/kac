import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { getImageByTag } from "../api/imageApi";
import SortableList from "./SortableList";

interface Props {
  keys: string[];
  titles: Record<string, string>;
  onSave: (keys: string[]) => Promise<void>;
  onClose: () => void;
}

// A small preview of one carousel photo.
function Thumb({ pageKey }: Readonly<{ pageKey: string }>) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getImageByTag(pageKey)
      .then((image: { signedUrl?: string | null } | null) => {
        if (active) setUrl(image?.signedUrl ?? null);
      })
      .catch(() => {
        // The row still shows the title.
      });
    return () => {
      active = false;
    };
  }, [pageKey]);

  return url ? (
    <img
      src={url}
      alt=""
      className="h-14 w-20 shrink-0 rounded-md object-cover"
      draggable={false}
    />
  ) : (
    <div className="h-14 w-20 shrink-0 rounded-md bg-yellow-medium" />
  );
}

// Admin-only: drag the carousel photos into a new order.
export default function ReorderSlidesDialog({
  keys,
  titles,
  onSave,
  onClose,
}: Readonly<Props>) {
  const [order, setOrder] = useState(keys);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const changed = order.some((key, index) => key !== keys[index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  }, [saving, onClose]);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(order);
      onClose();
    } catch (problem) {
      // api/index.ts rejects with a plain string.
      setError(typeof problem === "string" ? problem : "Could not save.");
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 font-alan-sans"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reorder-slides-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 p-5 pb-3">
          <div>
            <h2
              id="reorder-slides-title"
              className="text-xl font-bold text-blue-medium"
            >
              Reorder carousel photos
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Drag the handle on the right, or use the arrows. The carousel
              shows the photos in this order, left to right.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="w-auto! rounded-full p-1 text-slate-500 hover:bg-slate-100"
            onClick={onClose}
            disabled={saving}
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto px-5 py-2">
          <SortableList
            items={order}
            getKey={(key) => key}
            onReorder={(next) => setOrder(next)}
            disabled={saving}
            renderItem={(key, index, { rowProps, controls }) => (
              <div
                {...rowProps}
                className={`flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 ${rowProps.className}`}
              >
                <span className="w-5 shrink-0 text-center text-sm font-bold text-slate-500">
                  {index + 1}
                </span>
                <Thumb pageKey={key} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-blue-medium">
                  {titles[key] ?? "New event"}
                </span>
                {controls}
              </div>
            )}
          />
        </div>

        <div className="flex flex-col gap-2 p-5 pt-3">
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="w-auto! rounded-full border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="w-auto! rounded-full bg-yellow-dark! px-4 py-2 text-sm font-bold text-blue-medium disabled:opacity-50"
              onClick={save}
              disabled={saving || !changed}
            >
              {saving ? "Saving..." : "Save order"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
