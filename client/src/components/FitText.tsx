import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

interface FitTextProps {
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  style?: CSSProperties;
  "data-c"?: string;
  children: ReactNode;
  /** Changes whenever the text changes, so it is measured again. */
  fitKey: string;
  /** Smallest size, as a fraction of the size the CSS asks for. */
  minScale?: number;
  /** Try one line first. Without it the text wraps between words, never inside one. */
  oneLine?: boolean;
}

const fits = (el: HTMLElement) => el.scrollWidth <= el.clientWidth + 1;

// Largest size between lo and hi at which the text fits, or null if even lo is too big.
function shrink(el: HTMLElement, natural: number, minScale: number) {
  el.style.fontSize = "";
  if (fits(el)) return true;
  let lo = natural * minScale;
  let hi = natural;
  el.style.fontSize = `${lo}px`;
  if (!fits(el)) return false;
  for (let i = 0; i < 8; i += 1) {
    const mid = (lo + hi) / 2;
    el.style.fontSize = `${mid}px`;
    if (fits(el)) lo = mid;
    else hi = mid;
  }
  el.style.fontSize = `${lo}px`;
  return true;
}

function fit(el: HTMLElement, minScale: number, oneLine: boolean) {
  el.style.fontSize = "";
  el.style.whiteSpace = "";
  el.style.overflowWrap = "";
  const natural = parseFloat(getComputedStyle(el).fontSize);
  if (!natural || !el.clientWidth) return;

  if (oneLine) {
    el.style.whiteSpace = "nowrap";
    if (shrink(el, natural, minScale)) return;
  }
  el.style.whiteSpace = "normal";
  el.style.overflowWrap = "normal";
  if (!shrink(el, natural, minScale)) {
    // Even the smallest size has a word wider than the box: only now break it.
    el.style.overflowWrap = "anywhere";
  }
}

/** Text that gets smaller to fit its box instead of spilling onto another line. */
export default function FitText({
  as = "h2",
  className,
  style,
  "data-c": dataC,
  children,
  fitKey,
  minScale = 0.5,
  oneLine = false,
}: FitTextProps) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    let lastWidth = -1;
    const run = () => {
      lastWidth = el.clientWidth;
      fit(el, minScale, oneLine);
    };
    run();

    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== lastWidth) run();
    });
    observer.observe(el);

    // The web fonts are wider or narrower than the fallback, so measure again once they load.
    const fonts = document.fonts;
    fonts?.addEventListener?.("loadingdone", run);
    void fonts?.ready.then(run);

    return () => {
      observer.disconnect();
      fonts?.removeEventListener?.("loadingdone", run);
    };
  }, [fitKey, minScale, oneLine]);

  const Tag = as as "h2";
  return (
    <Tag
      ref={ref as RefObject<HTMLHeadingElement>}
      className={className}
      style={style}
      data-c={dataC}
    >
      {children}
    </Tag>
  );
}
