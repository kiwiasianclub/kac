// The server only accepts files up to 5MB, and its small machine runs out of
// memory decoding very large pictures. So photos that are heavy (over 5MB) or
// very large in pixels (a full-size camera photo exported small) get shrunk in
// the browser first. Anything else is sent untouched, so it isn't compressed
// twice.
const MAX_BYTES = 4.6 * 1024 * 1024;
const MAX_SIDE = 3200;
const QUALITIES = [0.95, 0.92, 0.88, 0.82];

export async function shrinkPhoto(file: File): Promise<File> {
  if (file.type === "image/gif") return file;

  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const longest = Math.max(bitmap.width, bitmap.height);
    if (file.size <= MAX_BYTES && longest <= MAX_SIDE) {
      bitmap.close();
      return file;
    }

    const scale = Math.min(1, MAX_SIDE / longest);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.imageSmoothingQuality = "high";
    // JPEG has no transparency, so start from white.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    // Use the best quality that fits under the limit.
    let blob: Blob | null = null;
    for (const quality of QUALITIES) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_BYTES) break;
    }
    if (!blob) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
