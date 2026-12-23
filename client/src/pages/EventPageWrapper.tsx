import { siteNow } from "../util/siteClock";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { getEventById } from "../api/eventApi";
import {
  deleteEvent,
  setGallerySort,
  setPhotoPublishing,
} from "../api/eventsApi";
import type { EventQuestion } from "../api/eventsApi";
import { getEventGallery, getGalleryImages } from "../api/imageApi";
import { useAuth } from "../auth/useAuth";
import EventFormModal from "../components/EventFormModal";
import {
  clearEventCache,
  readEventCache,
  writeEventCache,
} from "../util/eventCache";
import type { GalleryImage, GallerySort } from "../util/gallery";
import PastEventDetail from "./PastEventDetail";
import UpcomingEvent from "./UpcomingEvent";

import "../style/events.css";

export type EventRecord = {
  _id: string;
  id: string;
  slug: string;
  title: string;
  description: string;
  imageUrl: string;
  location: string;
  datetime: string;
  capacity?: number;
  releaseDatetime?: string;
  price?: number;
  status?: string | null;
  registrationRequired?: boolean;
  signUpUrl?: string;
  groupBuddyEnabled?: boolean;
  dietaryRequirementsEnabled?: boolean;
  customQuestions?: EventQuestion[];
  gallerySort?: GallerySort;
  photosPublished?: boolean | null;
  photosPublishAt?: string | null;
};

// How many photos are sent first. Matches what the page shows before "Load more".
const FIRST_PHOTOS = 30;

const EventPageWrapper = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { role, loading: authLoading } = useAuth();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setError(null);

      if (!id) {
        setEvent(null);
        setGalleryImages([]);
        setGalleryLoading(false);
        setError("Event not found");
        setLoading(false);
        return;
      }

      // Show what this browser saw last time straight away, then refresh it.
      const saved = readEventCache<EventRecord, GalleryImage>(id);
      if (saved) {
        setEvent(saved.event);
        setGalleryImages(saved.photos);
        setGalleryLoading(false);
        setLoading(false);
      } else {
        setLoading(true);
        setEvent(null);
        setGalleryImages([]);
        setGalleryLoading(true);
      }

      // The photos are asked for at the same time as the event, not after it.
      // The first screenful comes back on its own, so it shows up quickly
      // while the full list is still being prepared.
      const asList = (images: unknown) =>
        Array.isArray(images) ? (images as GalleryImage[]) : [];
      const firstPhotos = getEventGallery(id, FIRST_PHOTOS)
        .then(asList)
        .catch(() => null);
      const photosRequest: Promise<GalleryImage[] | null> = getEventGallery(id)
        .then(asList)
        .catch(() => null);

      try {
        const eventData: EventRecord = await getEventById(id);
        if (!active) return;
        setEvent(eventData);
        setLoading(false);

        if (new Date(eventData.datetime) > siteNow()) {
          setGalleryLoading(false);
          return;
        }

        const early = await Promise.race([
          firstPhotos,
          photosRequest.then(() => undefined),
        ]);
        if (!active) return;
        if (early && early.length > 0) {
          // Only until the full list arrives; never replaces a longer list.
          setGalleryImages((current) =>
            current.length > early.length ? current : early
          );
        }

        let images = await photosRequest;
        if (!active) return;
        if (images === null) {
          // Fall back to the older request if the new one did not work.
          try {
            const year = new Date(eventData.datetime).getFullYear();
            const older = await getGalleryImages(eventData.title, year);
            images = Array.isArray(older) ? older : [];
          } catch {
            images = saved?.photos ?? [];
          }
          if (!active) return;
        }
        setGalleryImages(images);
        writeEventCache(id, eventData, images);
      } catch (err) {
        if (active) {
          clearEventCache(id);
          setEvent(null);
          setError(
            typeof err === "string"
              ? err
              : err instanceof Error
                ? err.message
                : "Event not found"
          );
        }
      } finally {
        if (active) {
          setLoading(false);
          setGalleryLoading(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <div className="medium-content">Loading...</div>;
  if (error || !event) {
    return <div className="medium-content">{error ?? "Event not found"}</div>;
  }

  if (event._id.toLowerCase() !== id?.toLowerCase()) {
    return <div className="medium-content">Loading...</div>;
  }

  const now = siteNow();
  const eventDateTime = new Date(event.datetime);

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteEvent(event._id);
      toast.success("Event deleted.");
      navigate("/events");
    } catch (err) {
      setDeleteError(
        typeof err === "string"
          ? err
          : "Failed to delete event. Please try again."
      );
    } finally {
      setDeleting(false);
    }
  };

  // Members see the poster and details until there are public photos.
  const showEventInfoOnly =
    eventDateTime <= now &&
    !authLoading &&
    role !== "admin" &&
    !galleryLoading &&
    galleryImages.length === 0;

  const adminActions =
    role === "admin" ? (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="events-pill-button events-pill-button--outline"
        >
          <Pencil size={16} aria-hidden="true" />
          <span>Edit Event</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
          className="events-pill-button events-pill-button--danger"
        >
          <Trash2 size={16} aria-hidden="true" />
          <span>Delete Event</span>
        </button>
      </div>
    ) : null;

  return (
    <>
      {eventDateTime > now ? (
        <UpcomingEvent key={id} event={event} adminActions={adminActions} />
      ) : showEventInfoOnly ? (
        // Nothing to show in a gallery: keep the poster and details up, with
        // none of the sign-up parts.
        <UpcomingEvent
          key={`${id}-info`}
          event={{
            ...event,
            registrationRequired: false,
            signUpUrl: undefined,
          }}
          adminActions={adminActions}
        />
      ) : (
        <PastEventDetail
          event={event}
          gallery={galleryImages}
          galleryLoading={galleryLoading}
          onGalleryChanged={async () => {
            const images = await getGalleryImages(
              event.title,
              eventDateTime.getFullYear()
            );
            const fresh = Array.isArray(images) ? images : [];
            setGalleryImages(fresh);
            writeEventCache(event._id, event, fresh);
          }}
          onSortChange={async (mode) => {
            await setGallerySort(event._id, mode);
            setEvent((previous) =>
              previous ? { ...previous, gallerySort: mode } : previous
            );
          }}
          onPublishingChange={async (change) => {
            const saved = await setPhotoPublishing(event._id, change);
            setEvent((previous) =>
              previous
                ? {
                    ...previous,
                    photosPublished: saved.photosPublished,
                    photosPublishAt: saved.photosPublishAt ?? null,
                  }
                : previous
            );
          }}
          adminActions={adminActions}
        />
      )}

      {editOpen && (
        <EventFormModal
          event={event}
          onClose={() => setEditOpen(false)}
          onSaved={(saved) =>
            setEvent((previous) =>
              previous ? { ...previous, ...saved } : previous
            )
          }
        />
      )}

      {deleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-event-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-[6px_6px] shadow-yellow-medium sm:p-8"
          >
            <h2
              id="delete-event-title"
              className="text-2xl font-bold text-blue-medium"
            >
              Delete event?
            </h2>
            <p className="font-alan-sans mt-3 text-gray-600">
              This will permanently delete{" "}
              <strong className="text-blue-medium">{event.title}</strong>. This
              cannot be undone.
            </p>

            {deleteError && (
              <p
                role="alert"
                className="font-alan-sans mt-4 text-sm font-semibold text-red-600"
              >
                {deleteError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                disabled={deleting}
                className="w-auto! cursor-pointer rounded-full px-5 py-2 font-bold text-blue-medium underline-offset-4 hover:underline disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="events-pill-button events-pill-button--danger w-auto! disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete Event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default EventPageWrapper;
