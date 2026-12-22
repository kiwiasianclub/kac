export type GalleryImage = {
  id: string;
  originalName?: string;
  signedUrl: string;
  smallUrl?: string;
  uploadedAt?: string;
  takenAt?: string | null;
  pinned?: boolean;
  width?: number | null;
  height?: number | null;
};

export const downloadUrl = (id: string) => `/api/images/${id}/download`;

export type GallerySort =
  "uploaded" | "taken-asc" | "taken-desc" | "name-asc" | "name-desc";

export const GALLERY_SORTS: { value: GallerySort; label: string }[] = [
  { value: "uploaded", label: "Order uploaded" },
  { value: "taken-asc", label: "Time taken (earliest first)" },
  { value: "taken-desc", label: "Time taken (latest first)" },
  { value: "name-asc", label: "File name (A to Z)" },
  { value: "name-desc", label: "File name (Z to A)" },
];

// IMG_2 comes before IMG_10.
const names = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

const timeOf = (value?: string | null) => {
  const time = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(time) ? null : time;
};

// Pinned photos come first, then the chosen order. Photos with no time taken
// (uploaded before it was recorded) go after the ones that have it.
export function sortGallery(
  photos: GalleryImage[],
  mode: GallerySort = "uploaded"
) {
  const uploaded = (a: GalleryImage, b: GalleryImage) =>
    (timeOf(a.uploadedAt) ?? 0) - (timeOf(b.uploadedAt) ?? 0);
  const byName = (a: GalleryImage, b: GalleryImage) =>
    names.compare(a.originalName ?? "", b.originalName ?? "");

  return [...photos].sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;

    if (mode === "name-asc") return byName(a, b) || uploaded(a, b);
    if (mode === "name-desc") return byName(b, a) || uploaded(a, b);

    if (mode === "taken-asc" || mode === "taken-desc") {
      const first = timeOf(a.takenAt);
      const second = timeOf(b.takenAt);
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
