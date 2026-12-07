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

// What is already known about a photo, so revisited pages skip the spinner.
export function peekImageByTag<T>(tag: string): T | null {
  const cached = imageCache.get(`image:tag:${tag}`);
  if (!cached || cached.expiresAt <= Date.now()) return null;
  return (cached.data as T | undefined) ?? null;
}

export function invalidateImageByTag(tag: string) {
  imageCache.delete(`image:tag:${tag}`);
}

export function refreshImageByTag(tag: string) {
  invalidateImageByTag(tag);
  return getImageByTag(tag);
}

export function getImageByTag(tag: string) {
  return getCachedImage(`image:tag:${tag}`, () => {
    const res = api.get(`/images/tag/${encodeURIComponent(tag)}`);
    return res.then((response) => response.data);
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

export function deleteGalleryImage(id: string) {
  return api.delete(`/images/${id}`);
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
