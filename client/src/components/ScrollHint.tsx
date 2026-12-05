import { useEffect, useState } from "react";

// "Scroll Down" in the bottom right corner. It slides out of frame once the
// visitor starts scrolling, and back in at the top of the page.
export function ScrollHint({ onClick }: Readonly<{ onClick: () => void }>) {
  const [atTop, setAtTop] = useState(() => globalThis.scrollY < 40);

  useEffect(() => {
    const update = () => setAtTop(globalThis.scrollY < 40);
    update();
    globalThis.addEventListener("scroll", update, { passive: true });
    return () => globalThis.removeEventListener("scroll", update);
  }, []);

  return (
    // The wrapper slides and the button bounces, so the two don't fight.
    // Invisible at the end of the slide so it can't be tabbed to.
    <div
      className={`fixed bottom-4 right-6 z-40 hidden sm:block transition-all duration-500 ease-in-out motion-reduce:transition-none ${
        atTop ? "visible translate-x-0" : "invisible translate-x-[calc(100%+3rem)]"
      }`}
    >
      {/* about.css makes every button full width, hence w-auto!. */}
      <button
        type="button"
        data-c="scroll-hint"
        onClick={onClick}
        className="flex w-auto! flex-col items-center cursor-pointer text-blue-medium animate-bounce motion-reduce:animate-none"
      >
        <span className="text-sm font-medium">Scroll Down</span>
        <span className="text-2xl" aria-hidden="true">
          ↓
        </span>
      </button>
    </div>
  );
}
