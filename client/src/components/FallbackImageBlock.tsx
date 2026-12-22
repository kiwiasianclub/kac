import { useEffect, useState } from "react";
import { getImageByTag, peekImageByTag } from "../api/imageApi";
import { ImageBlock } from "./image_block/ImageBlock";

type Saved = { signedUrl?: string | null; smallUrl?: string | null };

/**
 * An image slot that shows another slot's picture until it gets one of its
 * own (e.g. an event thumbnail that falls back to the event poster).
 */
export function FallbackImageBlock({
  pageKey,
  fallbackTag,
  alt,
  editable = false,
  className,
  style,
}: Readonly<{
  pageKey: string;
  /** The slot to borrow the picture from while this one is empty. */
  fallbackTag: string;
  alt: string;
  editable?: boolean;
  className?: string;
  style?: React.CSSProperties;
}>) {
  const [fallback, setFallback] = useState<Saved | null>(() =>
    peekImageByTag<Saved>(fallbackTag)
  );

  useEffect(() => {
    let active = true;
    getImageByTag(fallbackTag)
      .then((data: Saved) => active && setFallback(data))
      .catch(() => {
        // Nothing to borrow: the plain placeholder shows instead.
      });
    return () => {
      active = false;
    };
  }, [fallbackTag]);

  return (
    <ImageBlock
      pageKey={pageKey}
      alt={alt}
      editable={editable}
      fallbackSrc={fallback?.smallUrl || fallback?.signedUrl || undefined}
      className={className}
      style={style}
    />
  );
}
