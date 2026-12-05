import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ImagePlus } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { deleteGalleryImage, postGalleryImage } from "../api/imageApi";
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

        {gallery.length > 0 ? (
          <PastEventGallery
            title={event.title}
            photos={visiblePhotos}
            onOpen={setActiveIndex}
            onDelete={isAdmin ? (id) => void removePhoto(id) : undefined}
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
