import { useState, useEffect, useRef } from "react";
import {
  getImageByTag,
  peekImageByTag,
  refreshImageByTag,
} from "../../api/imageApi";
import { UploadModal } from "./UploadModal";
import type { PhotoFrame } from "../executive/PhotoPositionControls";
import { imagePositionStyle } from "../../util/photoPosition";
import placeholder from "../../images/placeholder.webp";
import "../../style/image_block/ImageBlock.css";
import { Pencil } from "lucide-react";
import { useAuth } from "../../auth/useAuth";

interface ImageData {
  id: string | null;
  signedUrl: string | null;
  smallUrl?: string;
  originalName?: string;
  width?: number | null;
  height?: number | null;
  imageX?: number;
  imageY?: number;
  imageZoom?: number;
}

// Photos that are only ever shown small.
const SMALL_SLOTS =
  /^(logo|footer|title|membership-card|mascot-small)$|^title-|^sponsor-|^exec-image:/;

interface ImageBlockProps {
  pageKey: string;
  className?: string;
  style?: React.CSSProperties;
  alt: string;
  editable?: boolean;
  onImageUpdated?: () => void;
  fallbackSrc?: string;
}

export function ImageBlock({
  pageKey,
  className,
  style,
  alt,
  editable,
  onImageUpdated,
  fallbackSrc,
}: Readonly<ImageBlockProps>) {
  const { role } = useAuth();
  const [imageData, setImageData] = useState<ImageData | null>(() =>
    peekImageByTag<ImageData>(pageKey)
  );
  const [showModal, setShowModal] = useState(false);
  const [frame, setFrame] = useState<PhotoFrame>();
  const imageRef = useRef<HTMLImageElement>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    setImageData(peekImageByTag<ImageData>(pageKey));
    const loadImage = async () => {
      try {
        const data = await getImageByTag(pageKey);

        if (active) {
          setImageData(data);
        }
      } catch (err) {
        console.error(err);
        if (active) {
          setImageData({ id: null, signedUrl: null });
        }
      }
    };

    void loadImage();

    return () => {
      active = false;
    };
  }, [pageKey]);

  const useSmall =
    SMALL_SLOTS.test(pageKey) && Number(imageData?.imageZoom ?? 1) <= 1;
  const uploaded = (useSmall && imageData?.smallUrl) || imageData?.signedUrl;
  const src = uploaded || fallbackSrc || placeholder;
  const isFetching = imageData === null;
  const hasUploadedImage = Boolean(imageData?.signedUrl);
  const isImageLoading =
    hasUploadedImage && loadedSrc !== src && failedSrc !== src;

  // Older images were stored without dimensions, so fall back to the browser's
  // natural sizing once the file has loaded.
  const dimensions =
    imageData?.width && imageData?.height
      ? { width: imageData.width, height: imageData.height }
      : undefined;

  // Without metadata there is no box to hold the space, so an empty box does
  // until the image knows its natural size.
  const spinnerIsStandalone = isFetching || !dimensions;

  // No spinner: the space is held quietly and the photo fades in when ready.
  const spinner = (
    <div
      className={`image-block__loading${
        spinnerIsStandalone ? " image-block__loading--standalone" : ""
      }`}
      aria-hidden="true"
    />
  );

  return (
    <>
      <div
        className={className ? `image-block ${className}` : "image-block"}
        style={style}
      >
        {isFetching ? (
          spinner
        ) : (
          <>
            <img
              ref={imageRef}
              src={src}
              alt={alt}
              decoding="async"
              className={isImageLoading ? undefined : "image-block__img-ready"}
              width={dimensions?.width}
              height={dimensions?.height}
              onLoad={() => setLoadedSrc(src)}
              onError={() => setFailedSrc(src)}
              style={{
                ...imagePositionStyle(imageData),
                ...(isImageLoading
                  ? {
                      opacity: 0,
                      position: dimensions ? undefined : "absolute",
                    }
                  : undefined),
              }}
            />
            {isImageLoading && spinner}
          </>
        )}

        {editable && role === "admin" && (
          <button
            className="image-block__edit-btn"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              // Measure the photo's box so the preview matches it.
              const image = imageRef.current;
              const box = image?.closest<HTMLElement>(".image-block");
              if (image?.offsetWidth && image.offsetHeight && box) {
                const { objectFit, objectPosition } = getComputedStyle(image);
                // Some photos sit at the top of a taller or shorter box.
                const topped =
                  objectFit === "fill" &&
                  Math.abs(box.offsetHeight - image.offsetHeight) > 2;
                const shape = topped ? box : image;
                setFrame({
                  aspect: shape.offsetWidth / shape.offsetHeight,
                  fit: topped ? "top" : objectFit,
                  position: objectPosition,
                });
              } else {
                setFrame(undefined);
              }
              setShowModal(true);
            }}
            onPointerDown={(event) => event.stopPropagation()}
            title="Edit image"
          >
            <Pencil size={17} />
          </button>
        )}
      </div>

      {showModal && (
        <UploadModal
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            void (async () => {
              try {
                const data = await refreshImageByTag(pageKey);
                setImageData(data);
                onImageUpdated?.();
              } catch (err) {
                console.error(err);
              }
            })();
          }}
          tag={pageKey}
          frame={frame}
        />
      )}
    </>
  );
}
