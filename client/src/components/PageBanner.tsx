import { TitleMascot } from "./TitleMascot";
import "../style/page-banner.css";

// "FREQUENTLY ASKED QUESTIONS" -> "frequently-asked-questions"
const nameFor = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * The coloured bar at the top of a page: the heading on the left and the
 * page's mascot on the right.
 */
const PageBanner = ({
  title,
  mascotName,
}: {
  title: string;
  /** Which mascot picture to show. Defaults to one named after the title. */
  mascotName?: string;
}) => (
  <header className="page-banner">
    <div className="page-banner__inner">
      <h1
        className={`page-banner__title${
          title.length > 16 ? " page-banner__title--long" : ""
        }`}
      >
        {title}
      </h1>
      <div className="page-banner__mascot">
        <TitleMascot name={mascotName ?? nameFor(title)} />
      </div>
    </div>
  </header>
);

export default PageBanner;
