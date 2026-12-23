import { siteNowMs } from "./siteClock";
// When an event's photos can be seen by everyone. Mirrors the server
// (photosArePublic in server/src/util/galleryPhotos.ts).
export type PhotoPublishing = {
  photosPublished?: boolean | null;
  photosPublishAt?: string | null;
};

// Events saved before publishing existed have no setting and count as public.
export const photosArePublic = (event: PhotoPublishing, now = siteNowMs()) => {
  if (event.photosPublished === undefined || event.photosPublished === null) {
    return true;
  }
  if (event.photosPublished) return true;
  return (
    !!event.photosPublishAt && new Date(event.photosPublishAt).getTime() <= now
  );
};

// Set to go public later, and not there yet.
export const photosAreScheduled = (event: PhotoPublishing, now = siteNowMs()) =>
  !photosArePublic(event, now) && !!event.photosPublishAt;

export const thumbnailTag = (eventId: string) => `event-thumbnail:${eventId}`;
