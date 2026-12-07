import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Download, ImagePlus, Trash2 } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import {
  deleteGalleryImage,
  deleteGalleryImages,
  downloadGalleryZip,
  postGalleryImage,
} from "../api/imageApi";
import { shrinkPhoto } from "../util/shrinkPhoto";
import { PastEventLightbox } from "../components/PastEventLightbox";
import PastEventGallery from "../components/PastEventGallery";
import type { GalleryImage } from "../util/gallery";
import "../style/common.css";
import "../style/past-event-detail.css";
import "../style/events.css";

const PHOTOS_PER_LOAD = 30;

type EventRecord = {
  id: string;
  slug: string;
  title: string;
  description: string;
  imageUrl: string;
  location: string;
  datetime: string;
  status?: string | null;
};

interface PastEventDetailProps {
  event: EventRecord;
  gallery: GalleryImage[];
  adminActions?: ReactNode;
  onGalleryChanged: () => Promise<void>;
}

const PastEventDetail = ({
  event,
  gallery,
  adminActions,
  onGalleryChanged,
}: PastEventDetailProps) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [shown, setShown] = useState(PHOTOS_PER_LOAD);
  const [progress, setProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const visiblePhotos = gallery.slice(0, shown);
  const remaining = gallery.length - visiblePhotos.length;

  const reasonFor = (error: unknown) => {
    if (typeof error === "string") return error;
    return error instanceof Error ? error.message : "Upload failed";
  };

  const addPhotos = async (files: File[]) => {
    const year = new Date(event.datetime).getFullYear();
    const failed: string[] = [];
    setUploadError(null);

    // One at a time, so the server is not handling them all at once.
    for (const [index, file] of files.entries()) {
      setProgress(`Uploading ${index + 1} of ${files.length}...`);
      try {
        await postGalleryImage(await shrinkPhoto(file), event.title, year);
      } catch (error) {
        failed.push(`${file.name} (${reasonFor(error)})`);
      }
    }

    try {
      await onGalleryChanged();
    } catch {
      failed.push("Refresh the page to see the new photos");
    }

    setProgress(null);
    if (failed.length) setUploadError(`Problem with: ${failed.join(", ")}`);
  };

  const removePhoto = async (id: string) => {
    if (!window.confirm("Delete this photo?")) return;
    setUploadError(null);
    try {
      await deleteGalleryImage(id);
      await onGalleryChanged();
    } catch (error) {
      setUploadError(`Could not delete: ${reasonFor(error)}`);
    }
  };

  const closeViewer = () => setActiveIndex(null);

  // Only count photos that still exist (some may have been deleted).
  const chosen = gallery.filter((photo) => selected.has(photo.id));
  const allSelected = gallery.length > 0 && chosen.length === gallery.length;

  const toggleSelected = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const downloadChosen = () =>
    downloadGalleryZip(
      chosen.map((photo) => photo.id),
      event.title
    );

  const deleteChosen = async () => {
    const count = chosen.length;
    if (
      count === 0 ||
      !window.confirm(
        `Delete ${count} ${count === 1 ? "photo" : "photos"}? This can't be undone.`
      )
    )
      return;
    setDeleting(true);
    setUploadError(null);
    try {
      await deleteGalleryImages(chosen.map((photo) => photo.id));
      setSelected(new Set());
    } catch (error) {
      setUploadError(`Could not delete: ${reasonFor(error)}`);
    }
    try {
      await onGalleryChanged();
    } catch {
      setUploadError("Refresh the page to see the changes");
    }
    setDeleting(false);
  };

  const parsedDate = new Date(event.datetime);
  const formattedDate = !Number.isNaN(parsedDate.getTime())
    ? new Intl.DateTimeFormat("en-NZ", {
        dateStyle: "long",
      }).format(parsedDate)
    : "Date TBC";

  return (
    <div className="past-event-page">
      <div className="past-event-content">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/events" className="past-event-back-link">
            {"<"} Back to all events
          </Link>
          {adminActions}
        </div>
        <p className="past-event-subtitle">{formattedDate}</p>
        <h1 className="past-event-title">{event.title}</h1>
        {gallery.length > 0 && (
          <p className="past-event-count">
            {gallery.length} {gallery.length === 1 ? "photo" : "photos"}
          </p>
        )}

        {isAdmin && (
          <div className="mb-4 flex flex-col items-start gap-2">
            <label className="events-pill-button events-pill-button--outline cursor-pointer">
              <ImagePlus size={16} aria-hidden="true" />
              <span>{progress ?? "Add Photos"}</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                disabled={progress !== null}
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length) void addPhotos(files);
                }}
              />
            </label>
            {uploadError && <p className="text-red-700">{uploadError}</p>}
          </div>
        )}

        {gallery.length > 0 && (
          <div className="past-select-bar">
            {selecting ? (
              <>
                <button
                  type="button"
                  className="events-pill-button events-pill-button--outline"
                  onClick={() =>
                    setSelected(
                      allSelected
                        ? new Set()
                        : new Set(gallery.map((photo) => photo.id))
                    )
                  }
                >
                  {allSelected ? "Deselect all" : "Select all"}
                </button>
                <span className="past-select-bar__count">
                  {chosen.length} selected
                </span>
                <button
                  type="button"
                  className="events-pill-button"
                  disabled={chosen.length === 0}
                  onClick={downloadChosen}
                >
                  <Download size={16} aria-hidden="true" />
                  Download
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    className="events-pill-button events-pill-button--danger"
                    disabled={chosen.length === 0 || deleting}
                    onClick={() => void deleteChosen()}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    {deleting ? "Deleting..." : "Delete"}
                  </button>
                )}
                <button
                  type="button"
                  className="events-pill-button events-pill-button--outline"
                  onClick={stopSelecting}
                >
                  Done
                </button>
              </>
            ) : (
              <button
                type="button"
                className="events-pill-button events-pill-button--outline"
                onClick={() => setSelecting(true)}
              >
                Select photos
              </button>
            )}
          </div>
        )}

        {gallery.length > 0 ? (
          <PastEventGallery
            title={event.title}
            photos={visiblePhotos}
            onOpen={setActiveIndex}
            onDelete={isAdmin ? (id) => void removePhoto(id) : undefined}
            selecting={selecting}
            selected={selected}
            onToggle={toggleSelected}
          />
        ) : (
          <p className="past-event-empty">No photos uploaded yet.</p>
        )}

        {remaining > 0 && (
          <button
            type="button"
            className="past-event-more-button"
            onClick={() => setShown((count) => count + PHOTOS_PER_LOAD)}
          >
            Load more photos ({remaining} more)
          </button>
        )}
      </div>

      {activeIndex !== null && (
        <PastEventLightbox
          images={gallery}
          activeIndex={activeIndex}
          onClose={closeViewer}
          onSelectIndex={setActiveIndex}
        />
      )}
    </div>
  );
};

export default PastEventDetail;
