import type { CSSProperties } from "react";
import SponsorCard from "./SponsorCard";
import type { Sponsor } from "../util/sponsors";
import "../style/home-sponsors.css";

/** Seconds each logo takes to cross the page, so the speed stays the same. */
const SECONDS_PER_LOGO = 5;
/** Enough logos in each half of a row to be wider than any screen. */
const MIN_PER_HALF = 10;

function repeatToFill(sponsors: Sponsor[]) {
  if (sponsors.length === 0) return [];
  const copies = Math.ceil(MIN_PER_HALF / sponsors.length);
  return Array.from({ length: copies }, () => sponsors).flat();
}

type Props = {
  rows: Sponsor[][];
  /** Smaller logo tiles without names, for phones. */
  compact?: boolean;
};

/** Rows of sponsor logos that slide sideways by themselves. */
const SponsorMarquee = ({ rows, compact }: Readonly<Props>) => (
  <div className={`home-sponsors${compact ? " home-sponsors--compact" : ""}`}>
    {rows.map((row, rowIndex) => {
      const logos = repeatToFill(row);
      if (logos.length === 0) return null;
      const seconds = logos.length * SECONDS_PER_LOGO;
      return (
        <div key={rowIndex} className="home-sponsors__row">
          <div
            className="home-sponsors__track"
            style={
              {
                "--sponsors-time": `${seconds}s`,
                // The rows start part-way along, so they are not lined up.
                "--sponsors-delay": `${-(seconds * (rowIndex === 0 ? 0 : 0.37))}s`,
              } as CSSProperties
            }
          >
            {/* The same logos twice, so the loop has no gap. */}
            {[0, 1].map((copy) =>
              logos.map((sponsor, index) => (
                <div
                  key={`${copy}-${index}`}
                  className="home-sponsors__item"
                  aria-hidden={copy === 1 ? true : undefined}
                >
                  <SponsorCard
                    compact={compact}
                    name={sponsor.name}
                    description={sponsor.description}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      );
    })}
  </div>
);

export default SponsorMarquee;
