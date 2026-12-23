import axios from "axios";
import type { PreparedPhoto } from "../util/preparePhoto";
import api from "./index";

const imageCacheTtlMs = 14 * 60 * 1000;

type CacheEntry<T> = {
  data?: T;
  expiresAt: number;
  promise?: Promise<T>;
};

const imageCache = new Map<string, CacheEntry<unknown>>();

function getCachedImage<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const cached = imageCache.get(key) as CacheEntry<T> | undefined;

  if (cached?.data !== undefined && cached.expiresAt > now) {
    return Promise.resolve(cached.data);
  }

  if (cached?.promise) {
    return cached.promise;
  }

  const promise = fetcher()
    .then((data) => {
      imageCache.set(key, {
        data,
        expiresAt: Date.now() + imageCacheTtlMs,
      });

      return data;
    })
    .catch((error) => {
      imageCache.delete(key);
      throw error;
    });

  imageCache.set(key, {
    expiresAt: now + imageCacheTtlMs,
    promise,
  });

  return promise;
}

// ---- Site photos (logo, mascot, sponsors, executives, event pictures) ----
//
// The server sends all of them in one reply. That reply is also kept in the
// browser, so on the next visit every photo already knows its link and shows
// straight away, with no wait for the server. The links stay the same for
// days, so the browser also keeps the picture files themselves.

type Known = Record<string, unknown>;

const STORE_KEY = "kac-site-images-v1";
// Photo links last at least four days, so a two day old copy is still good.
const STORE_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;
const noImage = { id: null, signedUrl: null };

function readStored(): Known {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const { savedAt, images } = JSON.parse(raw);
    if (Date.now() - Number(savedAt) > STORE_MAX_AGE_MS) return {};
    return images && typeof images === "object" ? images : {};
  } catch {
    return {};
  }
}

function store(images: Known) {
  try {
    localStorage.setItem(
      STORE_KEY,
      JSON.stringify({ savedAt: Date.now(), images })
    );
  } catch {
    // Storage can be blocked; the photos still load from the server.
  }
}

let fromLastVisit: Known = readStored();
let fromServer: Known | null = null;
let siteRequest: Promise<Known | null> | null = null;
// Photos that were changed here (uploaded, moved), so they are asked for again.
const changed = new Set<string>();

const isPrivate = (tag: string) => tag.startsWith("profile-image:");

/** Asks for every site photo at once. Safe to call many times. */
export function loadSiteImages(): Promise<Known | null> {
  siteRequest ??= api
    .get("/images/site")
    .then((response) => {
      const images = (response.data ?? {}) as Known;
      fromServer = images;
      fromLastVisit = images;
      store(images);
      return images;
    })
    .catch(() => {
      // Older server or no connection: each photo asks for itself instead.
      // Try the bulk request again in a little while.
      setTimeout(() => (siteRequest = null), 30_000);
      return null;
    });
  return siteRequest;
}

function remember(tag: string, data: unknown) {
  if (isPrivate(tag)) return;
  fromLastVisit = { ...fromLastVisit, [tag]: data };
  if (fromServer) fromServer[tag] = data;
  store(fromLastVisit);
}

// What is already known about a photo, so pages show it without waiting.
export function peekImageByTag<T>(tag: string): T | null {
  const cached = imageCache.get(`image:tag:${tag}`);
  if (cached?.data !== undefined && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }
  if (isPrivate(tag)) return null;
  if (fromServer) return ((fromServer[tag] ?? noImage) as T) ?? null;
  return (fromLastVisit[tag] as T | undefined) ?? null;
}

export function invalidateImageByTag(tag: string) {
  imageCache.delete(`image:tag:${tag}`);
  changed.add(tag);
}

export function refreshImageByTag(tag: string) {
  invalidateImageByTag(tag);
  return getImageByTag(tag);
}

function fetchImageByTag(tag: string) {
  return api.get(`/images/tag/${encodeURIComponent(tag)}`).then((response) => {
    remember(tag, response.data);
    return response.data;
  });
}

export function getImageByTag(tag: string) {
  return getCachedImage(`image:tag:${tag}`, async () => {
    if (isPrivate(tag) || changed.has(tag)) return fetchImageByTag(tag);
    const all = await loadSiteImages();
    if (!all) return fetchImageByTag(tag);
    return all[tag] ?? noImage;
  });
}

export function getGalleryImages(tag: string, year: number) {
  const res = api.get("/images/gallery", { params: { tag, year } });
  return res.then((response) => response.data);
}

export function postImage(file: File, tag: string, galleryKey = false) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("tag", tag);
  formData.append("galleryKey", String(galleryKey));

  const res = api.post("/images", formData);
  return res.then((response) => {
    invalidateImageByTag(tag);
    return response.data;
  });
}

export function getCurrentProfileImage() {
  const res = api.get("/images/profile/me");
  return res.then((response) => response.data);
}

export function postCurrentProfileImage(file: File) {
  const formData = new FormData();
  formData.append("image", file);

  const res = api.post("/images/profile/me", formData);
  return res.then((response) => response.data);
}

export function saveImagePosition(tag: string, position: object) {
  const res = api.patch(
    `/images/tag/${encodeURIComponent(tag)}/position`,
    position
  );
  return res.then((response) => {
    invalidateImageByTag(tag);
    return response.data;
  });
}

export function saveCurrentProfileImagePosition(position: object) {
  const res = api.patch("/images/profile/me/position", position);
  return res.then((response) => response.data);
}

export function postGalleryImage(file: File, tag: string, year: number) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("tag", tag);
  formData.append("galleryKey", "true");
  formData.append("galleryYear", String(year));

  const res = api.post("/images", formData);
  return res.then((response) => response.data);
}

// Why a queued upload did not go through, and what is worth doing about it.
export class UploadFailure extends Error {
  readonly transient: boolean; // worth trying again straight away
  readonly retryable: boolean; // worth keeping the photo for a manual retry

  constructor(message: string, transient: boolean, retryable = transient) {
    super(message);
    this.transient = transient;
    this.retryable = retryable;
  }
}

// Like postGalleryImage, but reports progress and carries an id, so the server
// keeps only one copy if the same photo is sent twice (a refresh, a retry).
export async function uploadGalleryPhoto(
  photo: PreparedPhoto,
  tag: string,
  year: number,
  uploadId: string,
  takenAt: string | null,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
) {
  const formData = new FormData();
  formData.append("image", photo.main);
  if (photo.processed) {
    // The browser already made the smaller copies.
    formData.append("processed", "true");
    if (photo.display) formData.append("display", photo.display, "display");
    if (photo.small) formData.append("small", photo.small, "small");
  }
  formData.append("tag", tag);
  formData.append("galleryKey", "true");
  formData.append("galleryYear", String(year));
  formData.append("clientUploadId", uploadId);
  if (takenAt) formData.append("takenAt", takenAt);

  try {
    const response = await axios.post("/api/images", formData, {
      withCredentials: true,
      signal,
      onUploadProgress: (event) => {
        if (event.total) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      },
    });
    invalidateImageByTag(tag);
    return response.data;
  } catch (error) {
    if (axios.isCancel(error)) throw new UploadFailure("Cancelled", false);
    if (!axios.isAxiosError(error))
      throw new UploadFailure("Upload failed", true);
    const status = error.response?.status;
    if (!status) throw new UploadFailure("Lost connection", true);
    if (status === 401 || status === 403) {
      throw new UploadFailure("Sign in as an admin to finish", false, true);
    }
    const message = error.response?.data?.message;
    const text = typeof message === "string" ? message : "Upload failed";
    throw new UploadFailure(
      text,
      status >= 500 || status === 408 || status === 429
    );
  }
}

export function deleteGalleryImage(id: string) {
  return api.delete(`/images/${id}`);
}

export function pinGalleryImages(ids: string[], pinned: boolean) {
  return api.post("/images/gallery/pin", { ids, pinned });
}

export function deleteGalleryImages(ids: string[]) {
  return api.post("/images/gallery/delete", { ids });
}

// A normal form post, so the browser saves the zip as it arrives.
export function downloadGalleryZip(ids: string[], name: string) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/api/images/gallery/zip";
  form.style.display = "none";
  for (const [field, value] of [
    ["ids", ids.join(",")],
    ["name", name],
  ]) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = field;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
  form.remove();
}

// Photos for one event, asked for at the same time as the event itself.
// With `first`, only that many photos come back, so they can be shown sooner.
export function getEventGallery(eventId: string, first?: number) {
  return api
    .get(`/images/gallery/event/${encodeURIComponent(eventId)}`, {
      params: first ? { first } : undefined,
    })
    .then((response) => response.data);
}
