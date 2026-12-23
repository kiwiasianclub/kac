import api from "./index";
import { getData } from "./earlyData";

export interface EventQuestion {
  id: string;
  label: string;
  enabled: boolean;
  required: boolean;
}

// Payload for creating new event, doesn't include imageUrl or _id
// imageUrl: server-derived lookup tag (see addEvent in eventController.ts)
// _id: doesn't exist until the event is saved
export interface Event {
  title: string;
  description: string;
  datetime: string;
  location?: string;
  capacity?: number;
  price?: number;
  releaseDatetime?: string;
  infoReleaseDatetime?: string | null;
  photosPublished?: boolean | null;
  photosPublishAt?: string | null;
  registrationRequired?: boolean;
  signUpUrl?: string;
  groupBuddyEnabled?: boolean;
  dietaryRequirementsEnabled?: boolean;
  customQuestions?: EventQuestion[];
}

// Persisted event, as returned by the server
// Adds the two fields once object exists in database
export interface CreatedEvent extends Event {
  _id: string;
  imageUrl: string;
}

export interface EventsByTime {
  upcoming: CreatedEvent[];
  past: CreatedEvent[];
}

export type EventUpdate = Omit<
  Event,
  "capacity" | "releaseDatetime" | "infoReleaseDatetime"
> & {
  capacity?: number | null;
  releaseDatetime?: string | null;
  infoReleaseDatetime?: string | null;
};

export function getAllEvents(): Promise<EventsByTime> {
  return getData<EventsByTime>("/events");
}

export const getEventById = async (
  id: string
): Promise<CreatedEvent | undefined> => {
  return api.get(`/events/${id}`).then((response) => response.data);
};

export const createEvent = async (event: Event): Promise<CreatedEvent> => {
  const res = await api.post("/events", event);
  return res.data;
};

export const updateEvent = async (
  id: string,
  event: EventUpdate
): Promise<CreatedEvent> => {
  const res = await api.put(`/events/${id}`, event);
  return res.data;
};

export const setGallerySort = async (
  id: string,
  gallerySort: string
): Promise<void> => {
  await api.put(`/events/${id}`, { gallerySort });
};

// Publish now ({ published: true }), schedule ({ published: false, publishAt })
// or hide again ({ published: false }).
export const setPhotoPublishing = async (
  id: string,
  change: { published: boolean; publishAt?: string | null }
): Promise<CreatedEvent> => {
  const res = await api.put(`/events/${id}`, {
    photosPublished: change.published,
    photosPublishAt: change.publishAt ?? null,
  });
  return res.data;
};

export const deleteEvent = async (id: string): Promise<void> => {
  await api.delete(`/events/${id}`);
};
