import { TitleMascot } from "./TitleMascot";
import "../style/page-title.css";

// "FREQUENTLY ASKED QUESTIONS" -> "frequently-asked-questions"
const nameFor = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const PageTitle = ({ title }: { title: string }) => {
  return (
    <div className="page-title-container">
      <section className="page-title-section">
        <div className="page-title-inner">
          <div className="page-title-image">
            <TitleMascot name={nameFor(title)} />
          </div>
          <h1
            className={`page-title-heading${
              title.length > 16 ? " page-title-heading--long" : ""
            }`}
          >
            {title}
          </h1>
        </div>
      </section>
    </div>
  );
};

export default PageTitle;
