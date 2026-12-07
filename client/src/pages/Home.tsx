import "../style/common.css";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ImageBlock } from "../components/image_block/ImageBlock.tsx";
import kacoSilhouette from "../images/kaco-silhouette.png";
import ImageSlider from "../components/ImageSlider";
import kacoVector from "../images/kaco-vector.png";
import SponsorCard from "../components/SponsorCard";
import { useAuth } from "../auth/useAuth.ts";
import { getSponsors } from "../api/sponsorsApi";
import { getContent, updateContent } from "../api/contentApi";
import {
  RECENT_EVENT_SLIDES_CONTENT_ID,
  RECENT_EVENT_TITLES_CONTENT_ID,
} from "../constants/content";
import RecentEventPhotoControls from "../components/RecentEventPhotoControls";
import ReorderSlidesDialog from "../components/ReorderSlidesDialog";
import { EVENT_PAGE_KEYS, parseSlideKeys } from "../util/homeSlides";
import { pickRandomSponsors, type Sponsor } from "../util/sponsors";
import { WhatWeDoText } from "../components/WhatWeDoText";
import { InstagramSection } from "../components/InstagramSection";
import { ScrollHint } from "../components/ScrollHint";

const FEATURED_SPONSOR_COUNT = 8;

// Mobile stacks the tiles into a staggered 2/3/2 diamond rather than a uniform
// grid, so the wider middle row breaks out past the rows above and below it.
const MOBILE_SPONSOR_ROW_SIZES = [2, 3, 2];

const DEFAULT_EVENT_TITLES: Record<string, string> = Object.fromEntries(
  EVENT_PAGE_KEYS.map((pageKey) => [pageKey, pageKey])
);

const parseEventTitles = (content: string): Record<string, string> => {
  try {
    const parsed: unknown = JSON.parse(content);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const titles: Record<string, string> = {};
    for (const [pageKey, value] of Object.entries(parsed)) {
      if (typeof value === "string" && value.trim()) {
        titles[pageKey] = value;
      }
    }
    return titles;
  } catch {
    return {};
  }
};

// The hero wordmark scales with the viewport on small screens, then locks to the
// fixed desktop sizes from lg up. Margins are pinned so the tight leading is what
// controls the stack - the global h1 margins would otherwise spread it out.
// Every size here is !-flagged: common.css declares an unlayered `h1 { font-size:
// 3.3rem }`, and unlayered rules beat Tailwind's layered utilities regardless of
// specificity, so an unflagged text-* on an <h1> is silently dropped.
const HERO_LETTER =
  "text-[clamp(3.5rem,32.7vw,10.93rem)]! lg:text-[8rem]! xl:text-[10rem]! 2xl:text-[12rem]! " +
  "leading-[0.766]! lg:leading-[10%]! 2xl:leading-[60%]! font-bold " +
  "mt-0! mb-0! lg:mt-4! lg:mb-24!";

const Home = () => {
  const { user, hasAccount, loading, role } = useAuth();
  const isSignedIn = !!user && hasAccount;
  const [featuredSponsors, setFeaturedSponsors] = useState<Sponsor[]>([]);
  const [eventTitles, setEventTitles] =
    useState<Record<string, string>>(DEFAULT_EVENT_TITLES);
  const [slideKeys, setSlideKeys] = useState<string[]>(EVENT_PAGE_KEYS);
  // Until the saved list has loaded, editing it could overwrite it.
  const [slidesLoaded, setSlidesLoaded] = useState(false);
  const [focusSlide, setFocusSlide] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const centreSlide = useRef(EVENT_PAGE_KEYS[0]);
  const rememberCentre = useCallback((pageKey: string) => {
    centreSlide.current = pageKey;
  }, []);

  useEffect(() => {
    let active = true;

    getContent(RECENT_EVENT_SLIDES_CONTENT_ID)
      .then((data) => {
        if (!active) return;
        setSlideKeys(parseSlideKeys(data?.content));
        setSlidesLoaded(true);
      })
      .catch((error) => {
        // "Content not found" just means nothing has been changed yet.
        if (active && /not found/i.test(String(error))) setSlidesLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveSlides = async (keys: string[], focus: string | null) => {
    await updateContent(RECENT_EVENT_SLIDES_CONTENT_ID, JSON.stringify(keys));
    setSlideKeys(keys);
    setFocusSlide(focus);
  };

  useEffect(() => {
    let active = true;

    getContent(RECENT_EVENT_TITLES_CONTENT_ID)
      .then((data) => {
        if (!active) return;
        const stored =
          typeof data?.content === "string"
            ? parseEventTitles(data.content)
            : {};
        setEventTitles({ ...DEFAULT_EVENT_TITLES, ...stored });
      })
      .catch(() => {
        // Keep the default titles when no custom titles have been saved.
      });

    return () => {
      active = false;
    };
  }, []);

  // The hero fills whatever the header leaves of the first screen, so nothing
  // below it shows until the visitor scrolls.
  const heroRef = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState<number>();

  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>(".header");
    if (!header) return;
    const measure = () => setHeaderHeight(header.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  const scrollPastHero = () => {
    const next = heroRef.current?.nextElementSibling;
    if (!next) return;
    // On phones the next card overlaps the hero, so aim at the card itself.
    const card = next.firstElementChild ?? next;
    globalThis.scrollBy({
      top: card.getBoundingClientRect().top - (headerHeight ?? 0) - 16,
      behavior: "smooth",
    });
  };

  const handleTitleSave = async (pageKey: string, title: string) => {
    const nextTitles = { ...eventTitles, [pageKey]: title };
    await updateContent(
      RECENT_EVENT_TITLES_CONTENT_ID,
      JSON.stringify(nextTitles)
    );
    setEventTitles(nextTitles);
  };

  useEffect(() => {
    let active = true;

    getSponsors()
      .then((data: Sponsor[]) => {
        if (active) {
          setFeaturedSponsors(pickRandomSponsors(data, FEATURED_SPONSOR_COUNT));
        }
      })
      .catch((err) => console.error("Error loading sponsors:", err));

    return () => {
      active = false;
    };
  }, []);

  const sponsorRows = [
    featuredSponsors.slice(0, FEATURED_SPONSOR_COUNT / 2),
    featuredSponsors.slice(FEATURED_SPONSOR_COUNT / 2),
  ];

  const mobileSponsorRows = MOBILE_SPONSOR_ROW_SIZES.map((size, rowIndex) => {
    const start = MOBILE_SPONSOR_ROW_SIZES.slice(0, rowIndex).reduce(
      (total, count) => total + count,
      0
    );
    return featuredSponsors.slice(start, start + size);
  });

  const joinUsButton =
    !loading && !isSignedIn ? (
      <a href="/api/auth/google" className="button whitespace-nowrap">
        Join Us!
      </a>
    ) : null;

  return (
    <div className="mb-40">
      <ScrollHint onClick={scrollPastHero} />

      {/** HERO */}
      {/* On mobile the next card rides 12rem up over the hero, hence the extra. */}
      <section
        ref={heroRef}
        style={
          { "--header-height": `${headerHeight ?? 96}px` } as CSSProperties
        }
        className="section bg-yellow-light flex items-center max-lg:items-start justify-center max-lg:px-5! max-lg:pt-0! min-h-[calc(100svh-var(--header-height)+12rem)] lg:min-h-[calc(100svh-var(--header-height))]"
      >
        <div className="flex flex-col lg:flex-row items-center lg:items-end justify-center gap-8 max-lg:gap-4 2xl:gap-16 pt-8 2xl:pt-16 2xl:pb-24 mobile-shell">
          <div className="w-full lg:w-auto">
            <h2
              data-c="hero-welcome"
              className="px-0 lg:px-[2.4rem] 2xl:px-16 pb-0 max-lg:-mb-[7px] lg:pb-12 2xl:pb-0 font-monospace text-[clamp(1.5rem,7.55vw,2.53rem)] lg:text-[2.6rem]! 2xl:text-[2.8rem]! font-medium"
            >
              Welcome to
            </h2>
            <div data-c="hero-title">
              <div className="flex uppercase">
                <h1
                  className={`${HERO_LETTER} pl-0 lg:pl-8 2xl:pl-12 text-blue-medium`}
                >
                  K
                </h1>
                <h1 className={`${HERO_LETTER} text-blue-light`}>iwi</h1>
              </div>
              <div className="flex uppercase">
                <h1
                  className={`${HERO_LETTER} pl-0 lg:pl-8 2xl:pl-12 text-blue-medium`}
                >
                  A
                </h1>
                <h1 className={`${HERO_LETTER} text-blue-light`}>sian</h1>
              </div>
              <div className="flex uppercase lg:-mb-8 2xl:-mb-16">
                <h1
                  className={`${HERO_LETTER} pl-0 lg:pl-8 2xl:pl-12 text-blue-medium`}
                >
                  C
                </h1>
                <h1 className={`${HERO_LETTER} text-blue-light`}>lub</h1>
              </div>
            </div>

            {/** Sits under the wordmark on mobile, beside the mascot from lg up */}
            {joinUsButton && (
              <div className="text-center text-xl mt-6 lg:hidden">
                {joinUsButton}
              </div>
            )}
          </div>

          <div className="flex flex-row items-end">
            {/* Full-bleed via negative margins so the margin box still matches the
                content box - w-screen here would widen the flex container and
                drag the wordmark out with it. 2.5rem = the section's px-5 x2. */}
            <div className="shrink-0 -mx-5 w-[calc(100%+2.5rem)] overflow-hidden lg:mx-0 lg:w-[40vw] lg:overflow-visible">
              {/* Figma has the mascot at 545x445 inside a 390-wide frame, i.e.
                  140% of the viewport, so the wings crop at the screen edges.
                  That overscale only reads as intentional while the crop lands on
                  the edge - once .mobile-shell caps the column at 480 the cut
                  moves inland and the wings look chopped, so above 520 the mascot
                  sits at its natural width instead. */}
              <div className="w-full max-[520px]:w-[140%] max-[520px]:-ml-[20%] lg:ml-0 lg:w-full">
                <ImageBlock
                  pageKey="home-mascot"
                  alt="Club Mascot"
                  style={{ width: "100%" }}
                  editable={true}
                />
              </div>
            </div>
            <div className="hidden lg:block shrink-0 text-2xl ml-[-8vw] w-fit">
              {joinUsButton}
            </div>
          </div>
        </div>
      </section>

      {/** WHAT WE DO */}
      {/* On mobile the card rides up over the mascot, per the Figma. The section
          background goes transparent so only the card itself clips the mascot -
          an opaque background would cut it off in a straight line above the card.
          The page behind is already the same cream. */}
      <section
        data-c="wwd-section"
        className="section bg-yellow-light h-auto flex flex-col items-center justify-center gap-12 py-12 lg:py-8 max-lg:pb-8! max-lg:-mt-48 max-lg:px-5! max-lg:pt-0! max-lg:bg-transparent!"
      >
        <div
          data-c="wwd-card"
          className="card-shadow mobile-shell relative bg-yellow-dark w-full lg:w-9/10 2xl:w-8/10 justify-self-center rounded-[23px] lg:rounded-4xl h-auto pt-8 pb-8 px-6 lg:pt-14 lg:pb-12 lg:px-8"
        >
          <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-8">
            <div className="w-full lg:w-6/10 shrink-0 self-center">
              <ImageBlock
                pageKey="what-we-do"
                alt="What We Do"
                style={{
                  width: "100%",
                  height: "auto",
                  borderRadius: "1.6rem",
                }}
                editable={true}
              />
            </div>
            <div className="w-full lg:w-4/10 flex flex-col justify-between h-full self-center">
              <h2
                data-c="heading"
                className="mt-0! mb-0! font-monospace text-[1.8rem] lg:text-[2rem] xl:text-[2.6rem] font-medium"
              >
                WHAT WE DO:
              </h2>
              <WhatWeDoText />
              <div className="hidden lg:block text-xl mt-8 lg:mt-16">
                <Link
                  to="/about"
                  data-c="wwd-link"
                  className="px-8 py-2 rounded-full relative text-decoration-none text-yellow-light bg-blue-medium w-0.8 hover:bg-blue-light duration-300"
                  style={{ boxShadow: "1px 4px var(--color-grey-medium)" }}
                >
                  Learn More {">>"}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/** EVENTS */}
      {/* The section is only as tall as its content. The dragon behind it is
          scaled to fit, so it never adds blank space. From lg up the height
          tracks the width because the slides are sized from the width. */}
      <section className="section relative w-full overflow-hidden bg-yellow-light p-0! pt-4! pb-8! lg:pt-0! lg:pb-0! lg:h-[calc(43vw+225px)]">
        {/**
         * Desktop shows the CMS mascot behind the heading and slider. Mobile
         * uses the KACO silhouette as a watermark instead.
         */}
        <img
          src={kacoVector}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-contain object-top pointer-events-none select-none lg:hidden"
        />

        <div className="hidden lg:block absolute inset-y-0 right-0 left-[10vw]">
          <ImageBlock
            pageKey="mascot-bg"
            fallbackSrc={kacoSilhouette}
            alt="Events"
            className="events-watermark"
            style={{ transform: "scaleX(-1)" }}
            editable={false}
          />
        </div>

        <h2
          data-c="heading"
          className="mobile-shell relative uppercase font-monospace text-[1.8rem] lg:text-[2.6rem] font-medium text-center lg:absolute lg:inset-x-0 lg:top-6 lg:mt-0! lg:justify-self-center"
        >
          Our Recent Events:
        </h2>

        <div className="mobile-shell relative lg:absolute lg:inset-0 lg:top-[calc(83px-9.7vw)]">
          <ImageSlider
            pageKeys={slideKeys}
            titles={eventTitles}
            onSaveTitle={handleTitleSave}
            focusKey={focusSlide}
            onCentreChange={rememberCentre}
          />
        </div>

        {role === "admin" && slidesLoaded && (
          <div className="relative z-30 pt-4 lg:absolute lg:bottom-3 lg:right-6 lg:pt-0">
            <RecentEventPhotoControls
              count={slideKeys.length}
              onAdded={(added) =>
                saveSlides([...slideKeys, ...added], added[0])
              }
              onRemove={() => {
                const keys = slideKeys.filter(
                  (key) => key !== centreSlide.current
                );
                return saveSlides(keys, null);
              }}
              onReorder={() => setReordering(true)}
            />
          </div>
        )}

        {role === "admin" && reordering && (
          <ReorderSlidesDialog
            keys={slideKeys}
            titles={eventTitles}
            onClose={() => setReordering(false)}
            // Stay on the photo that is in the middle now.
            onSave={(keys) => saveSlides(keys, centreSlide.current)}
          />
        )}

        <div className="mobile-shell relative pt-10 text-center text-xl lg:hidden">
          <Link to="/events" className="button">
            More Events
          </Link>
        </div>
      </section>

      {/** INSTAGRAM */}
      <InstagramSection />

      {/** SPONSORS */}
      <section className="section bg-yellow-light">
        <div className="mobile-shell justify-self-center mt-8">
          <h2
            data-c="heading"
            className="-mt-8! max-lg:-mt-[45px]! pl-4 uppercase font-monospace text-[1.8rem] lg:text-[2.6rem] font-medium"
          >
            Our Sponsors:
          </h2>

          {/** Mobile - logo tiles in a staggered 2/3/2 stack, each row centred */}
          <div className="flex flex-col items-center gap-[14px] pt-[22px] pb-0 lg:hidden">
            {mobileSponsorRows.map((row, rowIndex) => (
              <div key={rowIndex} className="flex justify-center gap-[14px]">
                {row.map((sponsor) => (
                  <div key={sponsor.name} className="w-[27.2vw] max-w-[145px]">
                    <SponsorCard
                      compact
                      name={sponsor.name}
                      description={sponsor.description}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/** Desktop - two staggered rows of four */}
          <div className="hidden lg:block">
            {sponsorRows.map((row, rowIndex) => (
              <div
                key={rowIndex}
                className={`${rowIndex === 0 ? "pl-16" : "pl-32"} py-8 flex flex-row gap-12`}
              >
                {row.map((sponsor) => (
                  <div key={sponsor.name} className="w-[15vw]">
                    <SponsorCard
                      name={sponsor.name}
                      description={sponsor.description}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mobile-shell text-xl lg:text-2xl py-8 max-lg:pt-[47px] max-lg:pb-8 max-lg:text-center w-fit justify-self-center">
          <a href="/sponsors" className="button">
            Discover More
          </a>
        </div>
      </section>
    </div>
  );
};

export default Home;
