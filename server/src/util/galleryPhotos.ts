import { Image } from "../model/image";
import { Event } from "../model/event";

// Event gallery photos are found by the event's title and the year it is held
// in, so both have to be kept in step when an event is edited.

const nzYear = new Intl.DateTimeFormat("en-NZ", {
  year: "numeric",
  timeZone: "Pacific/Auckland",
});

export const eventYear = (date: Date) => Number(nzYear.format(date));

export const galleryFilter = (tag: string, year: number) => ({
  tag,
  galleryKey: true,
  // Older photos have no galleryYear, so go by when they were uploaded.
  $or: [
    { galleryYear: year },
    {
      galleryYear: null,
      uploadedAt: {
        $gte: new Date(Date.UTC(year, 0, 1)),
        $lt: new Date(Date.UTC(year + 1, 0, 1)),
      },
    },
  ],
});

type EventSlot = { title: string; year: number };

// Moves an event's photos when its title or year changes, so they still show.
export async function moveGalleryPhotos(from: EventSlot, to: EventSlot) {
  if (from.title === to.title && from.year === to.year) return 0;
  const result = await Image.updateMany(galleryFilter(from.title, from.year), {
    $set: { tag: to.title, galleryYear: to.year },
  });
  return result.modifiedCount;
}

// The same order the website uses (client/src/util/gallery.ts), so the first
// photos sent on their own are the ones shown first.
const names = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

type Sortable = {
  originalName?: string | null;
  uploadedAt?: Date | null;
  takenAt?: Date | null;
  pinned?: boolean | null;
};

export function sortGalleryPhotos<T extends Sortable>(
  photos: T[],
  mode: string = "uploaded"
) {
  const time = (value?: Date | null) => {
    const ms = value ? value.getTime() : Number.NaN;
    return Number.isNaN(ms) ? null : ms;
  };
  const uploaded = (a: T, b: T) =>
    (time(a.uploadedAt) ?? 0) - (time(b.uploadedAt) ?? 0);
  const byName = (a: T, b: T) =>
    names.compare(a.originalName ?? "", b.originalName ?? "");

  return [...photos].sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;

    if (mode === "name-asc") return byName(a, b) || uploaded(a, b);
    if (mode === "name-desc") return byName(b, a) || uploaded(a, b);

    if (mode === "taken-asc" || mode === "taken-desc") {
      const first = time(a.takenAt);
      const second = time(b.takenAt);
      if (first === null && second === null) return uploaded(a, b);
      if (first === null) return 1;
      if (second === null) return -1;
      if (first !== second) {
        return mode === "taken-asc" ? first - second : second - first;
      }
      return byName(a, b) || uploaded(a, b);
    }

    return uploaded(a, b);
  });
}

type PhotoPublishing = {
  photosPublished?: boolean | null;
  photosPublishAt?: Date | null;
};

// Can everyone see this event's photos? Events from before publishing existed
// have no setting at all, and their photos are already public.
export const photosArePublic = (
  event: PhotoPublishing,
  now: Date = new Date()
) => {
  if (event.photosPublished === undefined || event.photosPublished === null) {
    return true;
  }
  if (event.photosPublished) return true;
  return !!event.photosPublishAt && event.photosPublishAt <= now;
};

// True when these gallery photos belong to an event whose photos are not
// public yet. Photos with no matching event are left alone.
export async function galleryIsHidden(tag: string, year: number) {
  const events = await Event.find({ title: tag })
    .select("datetime photosPublished photosPublishAt")
    .lean();
  const matching = events.filter((event) => eventYear(event.datetime) === year);
  return matching.length > 0 && matching.every((e) => !photosArePublic(e));
}

// The year a stored gallery photo belongs to.
export const photoYear = (image: {
  galleryYear?: number | null;
  uploadedAt?: Date | null;
}) =>
  image.galleryYear ?? (image.uploadedAt ? eventYear(image.uploadedAt) : NaN);
