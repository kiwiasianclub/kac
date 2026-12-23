import "../style/page-banner.css";

/** The coloured bar with the page's heading, at the top of a page. */
const PageBanner = ({
  title,
  tone,
}: {
  title: string;
  /** Which page this is. Each page's bar has its own colour. */
  tone: "events" | "sponsors" | "faq" | "contact";
}) => (
  <section className={`page-banner page-banner--${tone}`}>
    <div className="page-banner__inner">
      <h1 className="page-banner__title">{title}</h1>
    </div>
  </section>
);

export default PageBanner;
