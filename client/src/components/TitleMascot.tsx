import { FallbackImageBlock } from "./FallbackImageBlock";

// The mascot picture that used to be shared by every page heading. A heading
// that has not been given its own picture keeps showing this one.
const DEFAULT_TAG = "title";

/**
 * The mascot beside a page heading. Every heading has its own picture, so
 * changing one leaves the others alone. Until a heading is given its own, it
 * shows the default mascot.
 */
export function TitleMascot({
  name,
  className,
  style,
}: Readonly<{
  /** A short name for the page, e.g. "events". It decides which picture is used. */
  name: string;
  className?: string;
  style?: React.CSSProperties;
}>) {
  return (
    <FallbackImageBlock
      pageKey={`title-${name}`}
      fallbackTag={DEFAULT_TAG}
      alt="Club Mascot"
      editable={true}
      className={className}
      style={style}
    />
  );
}
