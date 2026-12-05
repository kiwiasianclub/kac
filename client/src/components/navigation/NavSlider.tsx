import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

const slide = { type: "spring", bounce: 0, duration: 0.4 } as const;
const follow = { type: "spring", bounce: 0, duration: 0.2 } as const;
// How far the pointer travels before a click counts as a drag.
const DRAG_THRESHOLD = 6;

interface NavSliderProps {
  tabs: string[];
  routeFor: (tab: string) => string;
  currentPath: string;
}

// The desktop tab bar. The highlight can be dragged to another tab, and a paler
// one follows the mouse.
export function NavSlider({
  tabs,
  routeFor,
  currentPath,
}: Readonly<NavSliderProps>) {
  const navigate = useNavigate();
  const navRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const pillX = useMotionValue(0);
  const pillWidth = useMotionValue(0);
  const pillScale = useMotionValue(1);
  const isPillPlaced = useRef(false);
  const press = useRef<{ id: number; startX: number } | null>(null);
  const justDragged = useRef(false);
  // The tab under the highlight while it is being dragged.
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hover, setHover] = useState<{ left: number; width: number } | null>(
    null
  );
  const activeTabIndex = tabs.findIndex(
    (tab) => routeFor(tab) === currentPath
  );
  const isDragging = dragIndex !== null;

  // The highlight is one persistent element positioned from the active link's
  // offsetLeft/offsetWidth. Those are relative to the nav, so scroll position
  // (which a sticky header's page offset depends on) never affects it. It
  // slides only when the active link changes, and snaps into place on first
  // paint, when re-appearing after a non-tab page, or on resize.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const activeTab = tabRefs.current[activeTabIndex];
    if (!nav || !activeTab) {
      isPillPlaced.current = false;
      return;
    }

    let target = { left: -1, width: -1 };
    const place = (shouldAnimate: boolean) => {
      const left = activeTab.offsetLeft;
      const width = activeTab.offsetWidth;
      if (left === target.left && width === target.width) return;
      target = { left, width };

      if (shouldAnimate) {
        animate(pillX, left, slide);
        animate(pillWidth, width, slide);
      } else {
        pillX.jump(left);
        pillWidth.jump(width);
      }
    };

    place(isPillPlaced.current);
    isPillPlaced.current = true;

    const observer = new ResizeObserver(() => place(false));
    observer.observe(nav);
    for (const tab of tabRefs.current) {
      if (tab) observer.observe(tab);
    }

    return () => observer.disconnect();
  }, [activeTabIndex, pillX, pillWidth]);

  const pointerPosition = (clientX: number) =>
    clientX - (navRef.current?.getBoundingClientRect().left ?? 0);

  const nearestTab = (x: number) => {
    let nearest = 0;
    let best = Infinity;
    tabRefs.current.forEach((tab, index) => {
      if (!tab) return;
      const distance = Math.abs(tab.offsetLeft + tab.offsetWidth / 2 - x);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    return nearest;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    justDragged.current = false;
    if (event.button !== 0) return;
    press.current = { id: event.pointerId, startX: event.clientX };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = press.current;
    if (!current || current.id !== event.pointerId) return;

    // The button was let go outside the bar before a drag began.
    if (!isDragging && event.buttons === 0) {
      press.current = null;
      return;
    }
    if (
      !isDragging &&
      Math.abs(event.clientX - current.startX) < DRAG_THRESHOLD
    ) {
      return;
    }

    const x = pointerPosition(event.clientX);
    const index = nearestTab(x);
    const tab = tabRefs.current[index];
    const first = tabRefs.current[0];
    const last = tabRefs.current[tabs.length - 1];
    if (!tab || !first || !last) return;

    const width = tab.offsetWidth;
    const left = Math.min(
      Math.max(x - width / 2, first.offsetLeft),
      last.offsetLeft + last.offsetWidth - width
    );

    if (!isDragging) {
      event.currentTarget.setPointerCapture(event.pointerId);
      justDragged.current = true;
      animate(pillScale, 1.08, follow);
      setHover(null);
      // With no highlighted tab there is nothing to slide from.
      if (activeTabIndex === -1) {
        pillX.jump(left);
        pillWidth.jump(width);
      }
    }

    animate(pillX, left, follow);
    animate(pillWidth, width, follow);
    setDragIndex(index);
  };

  const endDrag = (index: number) => {
    const tab = tabRefs.current[index];
    if (tab) {
      animate(pillX, tab.offsetLeft, slide);
      animate(pillWidth, tab.offsetWidth, slide);
    }
    animate(pillScale, 1, slide);
    setDragIndex(null);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    press.current = null;
    if (!isDragging) return;

    const index = nearestTab(pointerPosition(event.clientX));
    endDrag(index);
    if (index !== activeTabIndex) void navigate(routeFor(tabs[index]));
  };

  const handlePointerCancel = () => {
    press.current = null;
    if (isDragging) endDrag(Math.max(activeTabIndex, 0));
  };

  // Letting go of a drag must not also count as a click on a link.
  const handleClickCapture = (event: MouseEvent) => {
    if (!justDragged.current) return;
    justDragged.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      ref={navRef}
      data-c="nav-bar"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={() => setHover(null)}
      onClickCapture={handleClickCapture}
      className={`hidden lg:flex flex-1 justify-center gap-1 xl:gap-2 w-fit rounded-full bg-yellow-medium relative select-none touch-none ${
        isDragging ? "cursor-grabbing" : ""
      }`}
    >
      <AnimatePresence>
        {hover && (
          <motion.span
            aria-hidden="true"
            data-nav-hover
            className="absolute inset-y-0 left-0 z-0 rounded-full bg-yellow-dark/35 pointer-events-none"
            initial={{ opacity: 0, x: hover.left, width: hover.width }}
            animate={{ opacity: 1, x: hover.left, width: hover.width }}
            exit={{ opacity: 0 }}
            transition={follow}
          />
        )}
      </AnimatePresence>
      {(activeTabIndex !== -1 || isDragging) && (
        <motion.span
          aria-hidden="true"
          data-nav-pill
          className="absolute inset-y-0 left-0 z-0 rounded-full bg-yellow-dark pointer-events-none"
          style={{ x: pillX, width: pillWidth, scale: pillScale }}
        />
      )}
      {tabs.map((tab, index) => (
        <Link
          key={tab}
          ref={(element) => {
            tabRefs.current[index] = element;
          }}
          to={routeFor(tab)}
          draggable={false}
          onPointerEnter={(event) => {
            if (event.pointerType !== "mouse" || press.current) return;
            const { offsetLeft, offsetWidth } = event.currentTarget;
            setHover({ left: offsetLeft, width: offsetWidth });
          }}
          // ! so these win over the site-wide link cursor.
          className={`group px-4 xl:px-8 py-2 xl:py-3 rounded-full relative text-decoration-none col-blue-medium w-0.8 ${
            isDragging
              ? "cursor-grabbing!"
              : index === activeTabIndex
                ? "cursor-grab!"
                : ""
          }`}
        >
          <span
            className={`relative z-10 inline-block uppercase text-base xl:text-xl transition-transform duration-200 ease-out motion-reduce:transition-none group-hover:-translate-y-0.5 group-hover:scale-110 group-active:scale-95 ${
              dragIndex === index ? "scale-110" : ""
            }`}
          >
            {tab}
          </span>
        </Link>
      ))}
    </div>
  );
}
