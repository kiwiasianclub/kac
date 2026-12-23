import { useSyncExternalStore } from "react";
import { UploadFailure, uploadGalleryPhoto } from "../api/imageApi";
import { readTakenAt } from "../util/photoTaken";
import { clearAllEventCaches } from "../util/eventCache";
import { preparePhoto, type PreparedPhoto } from "../util/preparePhoto";

// Event photos wait in this queue. Each one is kept in the browser's own
// storage (IndexedDB) until the server has it, so a refresh, a crash or a
// closed tab does not lose them: they carry on the next time an admin opens
// the site in the same browser.

export type UploadStatus =
  "waiting" | "preparing" | "uploading" | "done" | "error";

export interface UploadItem {
  id: string;
  name: string;
  size: number;
  eventTitle: string;
  year: number;
  status: UploadStatus;
  progress: number; // 0 to 100 of the file sent
  message?: string;
  retryable: boolean;
}

// One photo at a time, start to finish, so the small API machine only ever
// has one to work on.
const AT_ONCE = 1;
const TRIES = 5; // a restarting server can take half a minute to come back
const MAX_BYTES = 5 * 1024 * 1024; // the server's limit
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

// ---- Browser storage -------------------------------------------------------

interface SavedUpload {
  id: string;
  eventTitle: string;
  year: number;
  file: File;
}

const DB_NAME = "kac-uploads";
const STORE = "photos";
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb() {
  dbPromise ??= new Promise((resolve) => {
    try {
      if (!globalThis.indexedDB) return resolve(null);
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore(STORE, { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

// Storage is a bonus: if it is missing or full the queue still works until
// the page is closed.
async function store<T>(
  mode: IDBTransactionMode,
  action: (photos: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> {
  try {
    const db = await openDb();
    if (!db) return undefined;
    return await new Promise<T | undefined>((resolve) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(undefined);
    });
  } catch {
    return undefined;
  }
}

const saveCopy = (saved: SavedUpload) =>
  store("readwrite", (photos) => photos.put(saved));
const deleteCopy = (id: string) =>
  store("readwrite", (photos) => photos.delete(id));
const savedCopies = async () =>
  (await store("readonly", (photos) => photos.getAll())) as
    SavedUpload[] | undefined;

// ---- Queue -----------------------------------------------------------------

let items: UploadItem[] = [];
const originals = new Map<string, File>();
const prepared = new Map<string, PreparedPhoto>();
const preparing = new Map<string, Promise<PreparedPhoto>>();
// Photos the admin cancelled, and the request of the one being sent.
const cancelled = new Set<string>();
const requests = new Map<string, AbortController>();
const listeners = new Set<() => void>();
const uploadedListeners = new Set<(item: UploadItem) => void>();
let running = 0;
let resumed = false;

const emit = () => listeners.forEach((listener) => listener());

function change(id: string, patch: Partial<UploadItem>) {
  items = items.map((item) => (item.id === id ? { ...item, ...patch } : item));
  emit();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isBusy = (item: UploadItem) =>
  item.status === "waiting" ||
  item.status === "preparing" ||
  item.status === "uploading";

function failureOf(error: unknown) {
  if (error instanceof UploadFailure) return error;
  return new UploadFailure("Upload failed", true);
}

// Shrinking a photo takes a moment of this computer's time. It is started for
// the next photo while the current one is still uploading, so the server is
// never left waiting for it.
function getPrepared(id: string): Promise<PreparedPhoto> {
  const done = prepared.get(id);
  if (done) return Promise.resolve(done);

  let work = preparing.get(id);
  if (!work) {
    const original = originals.get(id);
    if (!original) return Promise.reject(new Error("Photo is gone"));
    work = preparePhoto(original)
      .then((photo) => {
        // Not kept if the photo was dismissed in the meantime.
        if (originals.has(id)) prepared.set(id, photo);
        return photo;
      })
      .finally(() => preparing.delete(id));
    preparing.set(id, work);
  }
  return work;
}

// Only one photo is prepared ahead, so memory use stays small.
function prepareNext() {
  const waiting = items.filter(
    (item) => item.status === "waiting" && originals.has(item.id)
  );
  if (waiting.some((item) => prepared.has(item.id) || preparing.has(item.id))) {
    return;
  }
  if (waiting[0]) getPrepared(waiting[0].id).catch(() => undefined);
}

async function run(id: string) {
  const item = items.find((entry) => entry.id === id);
  const original = originals.get(id);
  if (!item || !original) return;

  try {
    // Read before shrinking, which drops the camera data.
    const takenAt = await readTakenAt(original);
    const photo = await getPrepared(id);
    if (cancelled.has(id)) return;
    if (photo.main.size > MAX_BYTES) {
      throw new UploadFailure("Too big (the limit is 5 MB)", false);
    }
    prepareNext();

    for (let attempt = 1; ; attempt++) {
      if (cancelled.has(id)) return;
      change(id, { status: "uploading", progress: 0, message: undefined });
      const request = new AbortController();
      requests.set(id, request);
      try {
        await uploadGalleryPhoto(
          photo,
          item.eventTitle,
          item.year,
          id,
          takenAt,
          (p) => change(id, { progress: p }),
          request.signal
        );
        break;
      } catch (error) {
        const failure = failureOf(error);
        if (cancelled.has(id)) return;
        if (!failure.transient || attempt >= TRIES) throw failure;
        change(id, { message: `Trying again (${attempt}/${TRIES - 1})` });
        await sleep(attempt * 5000);
      } finally {
        requests.delete(id);
      }
    }

    if (cancelled.has(id)) {
      // Cancelled just as it finished: the server has it, so refresh the lists.
      clearAllEventCaches();
      return;
    }

    originals.delete(id);
    prepared.delete(id);
    await deleteCopy(id);
    change(id, { status: "done", progress: 100, message: undefined });
    clearAllEventCaches();
    uploadedListeners.forEach((listener) => listener(item));
  } catch (error) {
    if (cancelled.has(id)) return;
    const failure = failureOf(error);
    change(id, {
      status: "error",
      message: failure.message,
      retryable: failure.retryable,
    });
    if (!failure.retryable) {
      // Nothing more can be done for this one, so it is not kept.
      originals.delete(id);
      prepared.delete(id);
      void deleteCopy(id);
    }
  }
}

function pump() {
  while (running < AT_ONCE) {
    const next = items.find((item) => item.status === "waiting");
    if (!next) return;
    running++;
    change(next.id, { status: "preparing" });
    void run(next.id).finally(() => {
      running--;
      pump();
    });
  }
}

export function enqueueUploads(
  files: File[],
  eventTitle: string,
  year: number
): number {
  // A new batch starts a clean list.
  if (!items.some(isBusy)) {
    items = items.filter((item) => item.status !== "done");
  }

  let skipped = 0;
  for (const file of files) {
    const id = crypto.randomUUID();
    const entry = {
      id,
      name: file.name,
      size: file.size,
      eventTitle,
      year,
      progress: 0,
      retryable: false,
    };
    if (!TYPES.has(file.type)) {
      skipped++;
      items = [
        ...items,
        {
          ...entry,
          status: "error",
          message: "Not a JPEG, PNG, WebP or GIF photo",
        },
      ];
      continue;
    }
    originals.set(id, file);
    items = [...items, { ...entry, status: "waiting" }];
    void saveCopy({ id, eventTitle, year, file });
  }
  emit();
  pump();
  return skipped;
}

// Photos left over from before a refresh or a closed tab.
export async function resumeSavedUploads() {
  if (resumed) return;
  resumed = true;
  const saved = (await savedCopies()) ?? [];
  const fresh = saved.filter((copy) => !originals.has(copy.id));
  if (!fresh.length) return;

  for (const copy of fresh) originals.set(copy.id, copy.file);
  items = [
    ...items,
    ...fresh.map<UploadItem>((copy) => ({
      id: copy.id,
      name: copy.file.name,
      size: copy.file.size,
      eventTitle: copy.eventTitle,
      year: copy.year,
      status: "waiting",
      progress: 0,
      retryable: false,
    })),
  ];
  emit();
  pump();
}

export function retryUpload(id?: string) {
  items = items.map((item) =>
    item.status === "error" &&
    item.retryable &&
    (!id || item.id === id) &&
    originals.has(item.id)
      ? { ...item, status: "waiting", progress: 0, message: undefined }
      : item
  );
  emit();
  pump();
}

export function dismissUpload(id: string) {
  const item = items.find((entry) => entry.id === id);
  if (!item || isBusy(item)) return;
  originals.delete(id);
  prepared.delete(id);
  void deleteCopy(id);
  items = items.filter((entry) => entry.id !== id);
  emit();
}

// Stops a photo that is waiting or being sent, and removes it from the list.
// One that has been fully sent and is only being saved cannot be taken back.
export function cancelUpload(id: string) {
  const item = items.find((entry) => entry.id === id);
  if (!item || !isBusy(item)) return;
  if (item.status === "uploading" && item.progress >= 100) return;
  cancelled.add(id);
  requests.get(id)?.abort();
  originals.delete(id);
  prepared.delete(id);
  void deleteCopy(id);
  items = items.filter((entry) => entry.id !== id);
  emit();
  pump();
}

export function cancelAllUploads() {
  for (const item of items) cancelUpload(item.id);
}

export function clearFinishedUploads() {
  for (const item of items) {
    if (isBusy(item)) continue;
    originals.delete(item.id);
    prepared.delete(item.id);
    if (item.status !== "done") void deleteCopy(item.id);
  }
  items = items.filter(isBusy);
  emit();
}

// Called each time a photo reaches the server.
export function onPhotoUploaded(listener: (item: UploadItem) => void) {
  uploadedListeners.add(listener);
  return () => {
    uploadedListeners.delete(listener);
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => items;

export const useUploads = () => useSyncExternalStore(subscribe, snapshot);
