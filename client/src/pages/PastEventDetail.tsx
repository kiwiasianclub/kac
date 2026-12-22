import FitText from "../components/FitText";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Download, ImagePlus, Pin, PinOff, Trash2 } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import {
  deleteGalleryImage,
  deleteGalleryImages,
  downloadGalleryZip,
  pinGalleryImages,
} from "../api/imageApi";
import { enqueueUploads, onPhotoUploaded } from "../upload/uploadQueue";
import { PastEventLightbox } from "../components/PastEventLightbox";
import PastEventGallery from "../components/PastEventGallery";
import { FallbackImageBlock } from "../components/FallbackImageBlock";
import PhotoPublishControls from "../components/PhotoPublishControls";
import type { PublishChange } from "../components/PhotoPublishControls";
import { thumbnailTag } from "../util/photoPublishing";
import {
  GALLERY_SORTS,
  sortGallery,
  type GalleryImage,
  type GallerySort,
} from "../util/gallery";
import "../style/common.css";
import "../style/past-event-detail.css";
import "../style/events.css";
import "../style/upload-tray.css";

const PHOTOS_PER_LOAD = 30;

type EventRecord = {
  _id: string;
  id: string;
  slug: string;
  title: string;
  description: string;
  imageUrl: string;
  location: string;
  datetime: string;
  status?: string | null;
  gallerySort?: GallerySort;
  photosPublished?: boolean | null;
  photosPublishAt?: string | null;
};

interface PastEventDetailProps {
  event: EventRecord;
  gallery: GalleryImage[];
  galleryLoading?: boolean;
  adminActions?: ReactNode;
  onGalleryChanged: () => Promise<void>;
  onSortChange?: (mode: GallerySort) => Promise<void>;
  onPublishingChange?: (change: PublishChange) => Promise<void>;
}

const PastEventDetail = ({
  event,
  gallery,
  galleryLoading = false,
  adminActions,
  onGalleryChanged,
  onSortChange,
  onPublishingChange,
}: PastEventDetailProps) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const { role } = useAuth();
  const isAdmin = role === "admin";
  const [shown, setShown] = useState(PHOTOS_PER_LOAD);
  const [dragging, setDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  // Pinned photos first, then the order chosen for this event.
  const photos = sortGallery(gallery, event.gallerySort);
  const visiblePhotos = photos.slice(0, shown);
  const remaining = photos.length - visiblePhotos.length;
  const withoutTime = gallery.filter((photo) => !photo.takenAt).length;

  const reasonFor = (error: unknown) => {
    if (typeof error === "string") return error;
    return error instanceof Error ? error.message : "Upload failed";
  };

  const year = new Date(event.datetime).getFullYear();

  // The queue uploads in the background (see UploadTray), so this only hands
  // the photos over.
  const addPhotos = (files: File[]) => {
    setUploadError(null);
    const skipped = enqueueUploads(files, event.title, year);
    if (skipped) {
      setUploadError(
        `${skipped} ${skipped === 1 ? "file was" : "files were"} not a supported photo.`
      );
    }
  };

  // Show new photos as they arrive, a moment after the last one lands.
  const refreshLater = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const changed = useRef(onGalleryChanged);
  useEffect(() => {
    changed.current = onGalleryChanged;
  });
  useEffect(() => {
    const stop = onPhotoUploaded((item) => {
      if (item.eventTitle !== event.title || item.year !== year) return;
      clearTimeout(refreshLater.current);
      refreshLater.current = setTimeout(() => {
        changed
          .current()
          .catch(() =>
            setUploadError("Refresh the page to see the new photos")
          );
      }, 1200);
    });
    return () => {
      stop();
      clearTimeout(refreshLater.current);
    };
  }, [event.title, year]);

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

  const setPinned = async (ids: string[], pinned: boolean) => {
    setUploadError(null);
    try {
      await pinGalleryImages(ids, pinned);
      await onGalleryChanged();
    } catch (error) {
      setUploadError(
        `Could not ${pinned ? "pin" : "unpin"}: ${reasonFor(error)}`
      );
    }
  };

  const changeSort = async (mode: GallerySort) => {
    setUploadError(null);
    try {
      await onSortChange?.(mode);
    } catch (error) {
      setUploadError(`Could not change the order: ${reasonFor(error)}`);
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
        <FitText
          as="h1"
          className="past-event-title"
          fitKey={event.title}
          oneLine
          minScale={0.4}
        >
          {event.title}
        </FitText>
        {gallery.length > 0 && !galleryLoading && (
          <p className="past-event-count">
            {gallery.length} {gallery.length === 1 ? "photo" : "photos"}
          </p>
        )}

        {isAdmin && (
          <div className="past-admin">
            <div className="past-admin__thumb">
              <p className="past-admin__label">Event thumbnail</p>
              <div className="past-admin__thumb-frame">
                <FallbackImageBlock
                  pageKey={thumbnailTag(event._id)}
                  fallbackTag={event.imageUrl}
                  alt={`${event.title} thumbnail`}
                  editable={true}
                  style={{ width: "100%", height: "100%" }}
                />
              </div>
            </div>

            <div className="past-admin__actions">
              <div className="flex flex-col items-start gap-2">
                <div
                  className={`upload-drop${dragging ? " upload-drop--over" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const files = Array.from(e.dataTransfer.files);
                    if (files.length) addPhotos(files);
                  }}
                >
                  <label className="events-pill-button events-pill-button--outline cursor-pointer">
                    <ImagePlus size={16} aria-hidden="true" />
                    <span>Add Photos</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = "";
                        if (files.length) addPhotos(files);
                      }}
                    />
                  </label>
                </div>
                {uploadError && <p className="text-red-700">{uploadError}</p>}
              </div>

              {onPublishingChange && (
                <PhotoPublishControls
                  event={event}
                  onChange={onPublishingChange}
                />
              )}
            </div>
          </div>
        )}

        {isAdmin && onSortChange && gallery.length > 1 && (
          <div className="past-sort">
            <label htmlFor="gallery-sort">Photo order</label>
            <select
              id="gallery-sort"
              value={event.gallerySort ?? "uploaded"}
              onChange={(e) => void changeSort(e.target.value as GallerySort)}
            >
              {GALLERY_SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {(event.gallerySort ?? "uploaded").startsWith("taken") &&
              withoutTime > 0 && (
                <p>
                  {`${withoutTime} ${withoutTime === 1 ? "photo has" : "photos have"} no time taken, so ${withoutTime === 1 ? "it comes" : "they come"} last.`}
                </p>
              )}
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
                        : new Set(photos.map((photo) => photo.id))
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
                  <>
                    <button
                      type="button"
                      className="events-pill-button"
                      disabled={chosen.length === 0}
                      onClick={() =>
                        void setPinned(
                          chosen.map((photo) => photo.id),
                          true
                        )
                      }
                    >
                      <Pin size={16} aria-hidden="true" />
                      Pin
                    </button>
                    <button
                      type="button"
                      className="events-pill-button events-pill-button--outline"
                      disabled={chosen.length === 0}
                      onClick={() =>
                        void setPinned(
                          chosen.map((photo) => photo.id),
                          false
                        )
                      }
                    >
                      <PinOff size={16} aria-hidden="true" />
                      Unpin
                    </button>
                  </>
                )}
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
            onPin={
              isAdmin ? (id, pinned) => void setPinned([id], pinned) : undefined
            }
            selecting={selecting}
            selected={selected}
            onToggle={toggleSelected}
          />
        ) : galleryLoading ? (
          <div className="past-gallery-skeleton" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => (
              <span key={index} className="past-gallery-skeleton__tile" />
            ))}
          </div>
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
          images={photos}
          activeIndex={activeIndex}
          onClose={closeViewer}
          onSelectIndex={setActiveIndex}
        />
      )}
    </div>
  );
};

export default PastEventDetail;
