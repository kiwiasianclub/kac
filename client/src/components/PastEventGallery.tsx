import { useEffect, useRef, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { downloadUrl, type GalleryImage } from "../util/gallery";

const GAP = 4;

const shapeOf = (photo: GalleryImage) => {
  const ratio =
    photo.width && photo.height ? photo.width / photo.height : 3 / 2;
  // Very wide or very tall photos are cropped a little.
  return Math.min(2.2, Math.max(0.6, ratio));
};

// Packs photos into rows that fill the width exactly.
function buildRows(photos: GalleryImage[], width: number) {
  const target = width < 640 ? 130 : 190;
  const rows: { full: boolean; height: number; items: number[] }[] = [];
  let items: number[] = [];
  let total = 0;

  photos.forEach((photo, index) => {
    items.push(index);
    total += shapeOf(photo);
    const space = width - GAP * (items.length - 1);
    if (total * target >= space) {
      rows.push({ full: true, height: space / total, items });
      items = [];
      total = 0;
    }
  });

  // A short last row keeps its normal size instead of being stretched.
  if (items.length) rows.push({ full: false, height: target, items });
  return rows;
}

interface PastEventGalleryProps {
  title: string;
  photos: GalleryImage[];
  onOpen: (index: number) => void;
  onDelete?: (id: string) => void;
}

export default function PastEventGallery({
  title,
  photos,
  onOpen,
  onDelete,
}: Readonly<PastEventGalleryProps>) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width))
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="past-gallery">
      {width > 0 &&
        buildRows(photos, width).map((row) => (
          <div key={photos[row.items[0]].id} className="past-gallery__row">
            {row.items.map((index) => {
              const photo = photos[index];
              const shape = shapeOf(photo);
              return (
                <div
                  key={photo.id}
                  className="past-gallery__item"
                  style={{
                    height: row.height,
                    ...(row.full
                      ? { flex: `${shape} 1 0` }
                      : { flex: "0 1 auto", width: shape * row.height }),
                  }}
                >
                  <button
                    type="button"
                    className="past-gallery__open"
                    onClick={() => onOpen(index)}
                    aria-label={`Open photo ${index + 1}`}
                  >
                    <img
                      src={photo.smallUrl ?? photo.signedUrl}
                      alt={`${title} photo ${index + 1}`}
                      loading={index < 12 ? "eager" : "lazy"}
                      decoding="async"
                    />
                  </button>
                  <a
                    className="past-gallery__action past-gallery__download"
                    href={downloadUrl(photo.id)}
                    download
                    title="Download photo"
                    aria-label={`Download photo ${index + 1}`}
                  >
                    <Download size={16} />
                  </a>
                  {onDelete && (
                    <button
                      type="button"
                      className="past-gallery__action past-gallery__delete"
                      onClick={() => onDelete(photo.id)}
                      title="Delete photo"
                      aria-label={`Delete photo ${index + 1}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
}
