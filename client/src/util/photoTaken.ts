// Reads when a photo was taken from the camera data stored inside a JPEG.
// Returns a date as text, or null when the photo has none (screenshots, and
// photos that were edited by something that removes it).
//
// The camera records the clock time on the wall, with no time zone, so it is
// kept exactly as written and only used to put photos in order.
export async function readTakenAt(file: File): Promise<string | null> {
  try {
    if (file.type !== "image/jpeg") return null;
    const view = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;

    // Walk the JPEG's sections until the one holding the camera data.
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
      if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966) {
        return takenFromExif(view, offset + 10);
      }
      offset += 2 + view.getUint16(offset + 2);
    }
  } catch {
    // Damaged or cut-off camera data: treat it as missing.
  }
  return null;
}

function takenFromExif(view: DataView, tiff: number): string | null {
  const little = view.getUint16(tiff) === 0x4949;
  const u16 = (at: number) => view.getUint16(at, little);
  const u32 = (at: number) => view.getUint32(at, little);

  const findTag = (directory: number, tag: number) => {
    const count = u16(directory);
    for (let i = 0; i < count; i++) {
      const entry = directory + 2 + i * 12;
      if (u16(entry) === tag) return entry;
    }
    return -1;
  };

  const first = tiff + u32(tiff + 4);
  let entry = -1;
  const exifPointer = findTag(first, 0x8769);
  if (exifPointer >= 0) {
    const exif = tiff + u32(exifPointer + 8);
    entry = findTag(exif, 0x9003); // when the photo was taken
    if (entry < 0) entry = findTag(exif, 0x9004); // when it was digitised
  }
  if (entry < 0) entry = findTag(first, 0x0132); // when the file was last changed
  if (entry < 0) return null;

  const length = u32(entry + 4);
  const start = length > 4 ? tiff + u32(entry + 8) : entry + 8;
  let text = "";
  for (let i = 0; i < Math.min(length, 19); i++) {
    text += String.fromCharCode(view.getUint8(start + i));
  }

  const found = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(
    text
  );
  if (!found || Number(found[1]) < 1990) return null;
  const [, y, mo, d, h, mi, s] = found;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
}
