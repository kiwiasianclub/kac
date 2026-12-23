import { TitleMascot } from "./TitleMascot";
import "../style/page-banner.css";

// "OUR EVENTS" -> "our-events"
const nameFor = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * The coloured bar at the top of a page: the heading on the left, with the
 * page's picture fading in from the right behind it.
 */
const PageBanner = ({
  title,
  tone,
  mascotName,
}: {
  title: string;
  /** Which page this is. Each page's bar has its own colour. */
  tone: "events" | "sponsors" | "faq" | "contact";
  /** Which mascot picture to show. Defaults to one named after the title. */
  mascotName?: string;
}) => (
  <section className={`page-banner page-banner--${tone}`}>
    <div className="page-banner__bg">
      <TitleMascot name={mascotName ?? nameFor(title)} />
    </div>
    <div className="page-banner__inner">
      <h1 className="page-banner__title">{title}</h1>
    </div>
  </section>
);

export default PageBanner;
