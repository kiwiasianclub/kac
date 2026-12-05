import { useCallback, useEffect, useRef } from "react";
import type { TouchEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { downloadUrl, type GalleryImage } from "../util/gallery";

interface LightboxProps {
  images: GalleryImage[];
  activeIndex: number;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
}

export function PastEventLightbox({
  images,
  activeIndex,
  onClose,
  onSelectIndex,
}: Readonly<LightboxProps>) {
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const count = images.length;

  // Goes round to the other end after the first or last photo.
  const step = useCallback(
    (by: number) => onSelectIndex((activeIndex + by + count) % count),
    [activeIndex, count, onSelectIndex]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [step, onClose]);

  const handleTouchEnd = (e: TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || count < 2) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    }
  };

  const photo = images[activeIndex];
  if (!photo) return null;

  return createPortal(
    <div
      className="photo-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      onClick={onClose}
      onTouchStart={(e) => {
        touchStart.current =
          e.touches.length === 1
            ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
            : null;
      }}
      onTouchEnd={handleTouchEnd}
    >
      <img
        className="photo-viewer__image"
        src={photo.signedUrl}
        alt={`Photo ${activeIndex + 1}`}
        onClick={(e) => e.stopPropagation()}
      />

      <div className="photo-viewer__top" onClick={(e) => e.stopPropagation()}>
        <a
          className="photo-viewer__button"
          href={downloadUrl(photo.id)}
          download
          aria-label="Download photo"
          title="Download photo"
        >
          <Download size={22} />
        </a>
        <button
          type="button"
          className="photo-viewer__button"
          onClick={onClose}
          aria-label="Close"
          title="Close"
        >
          <X size={26} />
        </button>
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            className="photo-viewer__button photo-viewer__previous"
            onClick={(e) => {
              e.stopPropagation();
              step(-1);
            }}
            aria-label="Previous photo"
          >
            <ChevronLeft size={28} />
          </button>
          <button
            type="button"
            className="photo-viewer__button photo-viewer__next"
            onClick={(e) => {
              e.stopPropagation();
              step(1);
            }}
            aria-label="Next photo"
          >
            <ChevronRight size={28} />
          </button>
        </>
      )}

      <p className="photo-viewer__count">
        {activeIndex + 1} of {count}
      </p>
    </div>,
    document.body
  );
}
