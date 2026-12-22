import { shrinkPhoto } from "./shrinkPhoto";

// The browser, not the server, makes the sizes a photo is shown at. The API
// machine is small and slow at this: a big batch of photos made it run out of
// memory. Here each photo is made into a stored version plus two smaller copies
// (for tiles and for large pictures), and the server only has to keep them.

export type PreparedPhoto = {
  main: File;
  // Only set when the browser made the copies. The server then skips its own.
  display?: Blob;
  small?: Blob;
  processed: boolean;
};

// Longest side in pixels, matching what the server used to make.
const STORED_SIDE = 4000;
const DISPLAY = { side: 2400, quality: 0.9 };
const SMALL = { side: 1200, quality: 0.85 };
const MAX_BYTES = 4.6 * 1024 * 1024;
const MAIN_QUALITIES = [0.95, 0.92, 0.88, 0.82, 0.75];

type Format = "image/webp" | "image/jpeg";

let format: Promise<Format> | undefined;
// Some browsers cannot save WebP from a canvas and quietly give back a PNG.
const bestFormat = () => {
  format ??= new Promise<Format>((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2;
    canvas.toBlob(
      (blob) =>
        resolve(blob?.type === "image/webp" ? "image/webp" : "image/jpeg"),
      "image/webp",
      0.8
    );
  });
  return format;
};

const encode = (
  bitmap: ImageBitmap,
  side: number,
  quality: number,
  type: Format
) =>
  new Promise<Blob | null>((resolve) => {
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, side / longest);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return resolve(null);
    context.imageSmoothingQuality = "high";
    // JPEG has no transparency, so start from white.
    if (type === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(resolve, type, quality);
  });

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  // Pictures with transparency or animation, and formats this browser cannot
  // read, are left to the server as before.
  const fallback = async (): Promise<PreparedPhoto> => ({
    main: await shrinkPhoto(file),
    processed: false,
  });
  if (file.type !== "image/jpeg" && file.type !== "image/webp") {
    return fallback();
  }

  let bitmap: ImageBitmap | undefined;
  try {
    const type = await bestFormat();
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const longest = Math.max(bitmap.width, bitmap.height);

    let main: Blob | null = null;
    for (const quality of MAIN_QUALITIES) {
      main = await encode(bitmap, STORED_SIDE, quality, type);
      if (main && main.type === type && main.size <= MAX_BYTES) break;
    }
    if (!main || main.type !== type) return fallback();

    const make = async ({ side, quality }: typeof SMALL) => {
      if (longest <= side) return undefined;
      const blob = await encode(bitmap!, side, quality, type);
      return blob && blob.type === type ? blob : undefined;
    };
    const display = await make(DISPLAY);
    const small = await make(SMALL);
    // A copy that failed to encode would leave the server to make it anyway,
    // so in that case let the server do all of it.
    if (
      (longest > DISPLAY.side && !display) ||
      (longest > SMALL.side && !small)
    ) {
      return fallback();
    }

    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    const extension = type === "image/webp" ? "webp" : "jpg";
    return {
      main: new File([main], `${base}.${extension}`, { type }),
      display,
      small,
      processed: true,
    };
  } catch {
    return fallback();
  } finally {
    bitmap?.close();
  }
}
