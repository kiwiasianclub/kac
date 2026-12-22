import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from "motion/react";
import { ImageBlock } from "./image_block/ImageBlock";
import { EditableTitle } from "./EditableTitle";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ImageSliderProps {
  pageKeys: string[];
  titles?: Record<string, string>;
  onSaveTitle?: (pageKey: string, title: string) => Promise<void>;
  /** Which photo to bring to the centre, e.g. one just added. */
  focusKey?: string | null;
  onCentreChange?: (pageKey: string) => void;
  /** Move to the next photo by itself after this many milliseconds. */
  autoAdvanceMs?: number;
}

/** Trackpad travel, in pixels, that moves the carousel on by one photo. */
const WHEEL_STEP = 380;
const SETTLE = { type: "spring", bounce: 0, duration: 0.45 } as const;

const mod = (value: number, total: number) => ((value % total) + total) % total;

/** How far a slide is from the centre, going the short way round the loop. */
const offsetFrom = (position: number, index: number, total: number) =>
  mod(index - position + total / 2, total) - total / 2;

const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

/** Where a slide sits for a given offset: 0 is centre, -1 left, 1 right. */
function placement(offset: number, total: number, compact: boolean) {
  const distance = Math.abs(offset);
  // The desktop carousel drops the centre slide well below the midline so it
  // clears the heading floating above it. On mobile there is nothing overhead
  // and far less room, so the stack sits much closer to centre.
  const side = compact
    ? { x: 85, y: 0, scale: 0.7, centreY: 0 }
    : { x: 90, y: -20, scale: 0.6, centreY: 24 };
  const near = Math.min(distance, 1);
  const beyond = Math.max(distance - 1, 0);
  // Slides past the side positions fade out before they wrap to the other end.
  const fadeEnd = Math.min(2, total / 2);

  return {
    x: Math.sign(offset) * (near * side.x + beyond * 25),
    y: mix(side.centreY, side.y, near),
    scale: mix(1.1, side.scale, near) - beyond * 0.15,
    opacity: fadeEnd > 1 ? Math.max(0, 1 - beyond / (fadeEnd - 1)) : 1,
    // Stays below the arrows, which are at z-20.
    zIndex: Math.max(1, Math.round(12 - distance * 4)),
  };
}

interface SlideProps {
  index: number;
  total: number;
  compact: boolean;
  position: MotionValue<number>;
  onSelect: (index: number) => void;
  children: React.ReactNode;
}

function Slide({
  index,
  total,
  compact,
  position,
  onSelect,
  children,
}: Readonly<SlideProps>) {
  const at = (value: number) =>
    placement(offsetFrom(value, index, total), total, compact);
  const x = useTransform(() => `${at(position.get()).x}%`);
  const y = useTransform(() => `${at(position.get()).y}%`);
  const scale = useTransform(() => at(position.get()).scale);
  const opacity = useTransform(() => at(position.get()).opacity);
  const zIndex = useTransform(() => at(position.get()).zIndex);
  const visibility = useTransform(() =>
    at(position.get()).opacity > 0.01 ? "visible" : "hidden"
  );

  return (
    <motion.div
      data-slide={index}
      style={{
        position: "absolute",
        x,
        y,
        scale,
        opacity,
        zIndex,
        visibility,
      }}
      className="w-[68%] lg:w-[50%] rounded-xl overflow-hidden"
      /* Mobile has no chevrons, so tapping a peeking card brings it forward. */
      onClick={() => {
        if (compact) onSelect(index);
      }}
    >
      {children}
    </motion.div>
  );
}

const ImageSlider = ({
  pageKeys,
  titles,
  onSaveTitle,
  focusKey,
  onCentreChange,
  autoAdvanceMs,
}: ImageSliderProps) => {
  const total = pageKeys.length;
  // Which photo is centred. It is fractional while being swiped, and keeps
  // counting up or down as the carousel loops round.
  const position = useMotionValue(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const panStart = useRef(0);
  const dragged = useRef(false);
  const heading = useRef(0); // where the arrows are currently taking us

  const [isCompact, setIsCompact] = useState(
    () => globalThis.matchMedia("(max-width: 63.999rem)").matches
  );

  useEffect(() => {
    const compact = globalThis.matchMedia("(max-width: 63.999rem)");
    const handleChange = (event: MediaQueryListEvent) => {
      setIsCompact(event.matches);
    };

    compact.addEventListener("change", handleChange);
    return () => compact.removeEventListener("change", handleChange);
  }, []);

  useMotionValueEvent(position, "change", (value) => {
    setActiveIndex(mod(Math.round(value), total));
  });

  const centreKey = pageKeys[mod(activeIndex, total)];
  useEffect(() => {
    onCentreChange?.(centreKey);
  }, [centreKey, onCentreChange]);

  const glideTo = (target: number) => {
    heading.current = target;
    animate(position, target, SETTLE);
  };

  /** Bring one slide to the centre, going the short way. */
  const handleSelect = (index: number) => {
    const here = Math.round(position.get());
    glideTo(here + Math.round(offsetFrom(here, index, total)));
  };

  const step = (by: number) => {
    const from = position.isAnimating()
      ? heading.current
      : Math.round(position.get());
    glideTo(from + by);
  };

  // Moves on by itself, but waits while someone is pointing at it, typing in
  // it, or has the page in another tab. Any move (arrows, dots, swipes) starts
  // the wait again.
  const [pointing, setPointing] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageHidden, setPageHidden] = useState(() => document.hidden);

  useEffect(() => {
    const update = () => setPageHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const holding = pointing || focused || pageHidden;
  useEffect(() => {
    if (!autoAdvanceMs || total < 2 || holding) return;
    const reduced = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const timer = setTimeout(() => step(1), autoAdvanceMs);
    return () => clearTimeout(timer);
    // step only uses refs and the motion value, so it is safe to leave out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, holding, autoAdvanceMs, total]);

  const hold = {
    onPointerEnter: () => setPointing(true),
    onPointerLeave: () => setPointing(false),
    onFocus: () => setFocused(true),
    onBlur: (event: React.FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setFocused(false);
      }
    },
  };

  // Jump to a requested photo; also keeps the centre valid if one is removed.
  const keyList = pageKeys.join("|");
  useEffect(() => {
    const wanted = focusKey ? pageKeys.indexOf(focusKey) : -1;
    const next = wanted >= 0 ? wanted : mod(Math.round(position.get()), total);
    position.stop();
    position.jump(next); // updates the dots too
    // pageKeys is covered by keyList.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyList, focusKey]);

  // Two-finger sideways swipes on a trackpad move the photos with the fingers
  // (macOS keeps sending smaller movements afterwards, which gives the glide).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let settle: ReturnType<typeof setTimeout> | undefined;

    const handleWheel = (event: WheelEvent) => {
      // Up-and-down scrolling stays with the page.
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      // Also stops the browser treating the swipe as "back a page".
      event.preventDefault();
      const pixels = event.deltaX * (event.deltaMode === 1 ? 16 : 1);
      position.stop();
      position.set(position.get() + pixels / WHEEL_STEP);
      clearTimeout(settle);
      settle = setTimeout(() => {
        animate(position, Math.round(position.get()), SETTLE);
      }, 130);
    };

    // Otherwise dragging with a mouse picks up a copy of the photo instead.
    // (React's onDragStart means something else on a motion element.)
    const noGhostImage = (event: Event) => event.preventDefault();

    stage.addEventListener("wheel", handleWheel, { passive: false });
    stage.addEventListener("dragstart", noGhostImage);
    return () => {
      stage.removeEventListener("dragstart", noGhostImage);
      stage.removeEventListener("wheel", handleWheel);
      clearTimeout(settle);
    };
  }, [position]);

  /** Dragging distance, in pixels, between one photo and the next. */
  const dragStep = () =>
    (stageRef.current?.offsetWidth ?? 600) * (isCompact ? 0.55 : 0.4);

  // A drag shouldn't also count as a click on whatever it ended over.
  const swallowClickAfterDrag = (event: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <>
      <div
        className="relative aspect-[10/7] h-auto w-full lg:aspect-auto lg:h-full"
        {...hold}
      >
        {/* Swipe or drag anywhere over the photos. pan-y leaves vertical page
            scrolling to the browser on touch screens. */}
        <motion.div
          ref={stageRef}
          data-carousel
          className="flex items-center flex-col justify-center h-full w-full select-none touch-pan-y overscroll-x-contain"
          onPointerDownCapture={() => {
            dragged.current = false;
          }}
          onPanStart={() => {
            position.stop();
            panStart.current = position.get();
            dragged.current = true;
          }}
          onPan={(_, info) => {
            position.set(panStart.current - info.offset.x / dragStep());
          }}
          onPanEnd={(_, info) => {
            const now = position.get();
            // A quick flick carries on a little further.
            const flung = now - (info.velocity.x * 0.15) / dragStep();
            glideTo(Math.round(Math.max(now - 3, Math.min(now + 3, flung))));
          }}
          onClickCapture={swallowClickAfterDrag}
        >
          {pageKeys.map((pageKey, index) => {
            const title = titles?.[pageKey] ?? "New event";

            return (
              <Slide
                key={pageKey}
                index={index}
                total={total}
                compact={isCompact}
                position={position}
                onSelect={handleSelect}
              >
                <div
                  data-c="slide-card"
                  className="bg-white justify-self-left rounded-2xl px-4 pt-4 pb-1 lg:px-8 lg:pt-8 lg:pb-2 flex flex-col"
                >
                  <div className="w-full">
                    <ImageBlock
                      pageKey={pageKey}
                      alt={title}
                      className="event-slide"
                      style={{ borderRadius: "0.8rem" }}
                      editable={true}
                    />
                  </div>
                  <h3 className="mt-2 mb-1 lg:mt-4 lg:mb-2 justify-self-start! font-sans text-[0.9rem] lg:text-[1.4rem]">
                    <EditableTitle
                      value={title}
                      onSave={
                        onSaveTitle
                          ? (nextTitle) => onSaveTitle(pageKey, nextTitle)
                          : undefined
                      }
                    />
                  </h3>
                </div>
              </Slide>
            );
          })}
        </motion.div>
        <div className="hidden lg:block absolute z-20 right-[calc(130%*1.2/2)] top-5/8 w-fit! h-fit! rounded-full p-8">
          <ChevronLeft
            size={"3rem"}
            data-c="slide-arrow"
            aria-label="Previous photo"
            onClick={() => step(-1)}
            className="stroke-blue-medium stroke-3 hover:rotate-34 duration-200 transition cursor-pointer"
          />
        </div>
        <div className="hidden lg:block absolute z-20 left-[calc(130%*1.2/2)] top-5/8 w-fit! h-fit! rounded-full p-8">
          <ChevronRight
            size={"3rem"}
            data-c="slide-arrow"
            aria-label="Next photo"
            onClick={() => step(1)}
            className="stroke-blue-medium stroke-3 hover:-rotate-34 duration-200 transition cursor-pointer"
          />
        </div>
      </div>

      {/** Dot controls showing which photo is up front. On mobile they also
       * replace the chevrons, which would sit outside the viewport; they stay in
       * normal flow, below the absolutely positioned cards, so they never land
       * on top of a caption. On desktop they sit along the bottom edge of the
       * carousel, under the centre card. */}
      <div
        className="relative z-20 flex flex-wrap justify-center gap-2 px-4 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-2 lg:gap-3"
        {...hold}
      >
        {pageKeys.map((pageKey, index) => (
          <button
            key={pageKey}
            aria-current={activeIndex === index}
            aria-label={`Show ${titles?.[pageKey] ?? "New event"}`}
            className={`slider-dot${activeIndex === index ? " is-active" : ""}`}
            onClick={() => handleSelect(index)}
            type="button"
          />
        ))}
      </div>
    </>
  );
};

export default ImageSlider;
