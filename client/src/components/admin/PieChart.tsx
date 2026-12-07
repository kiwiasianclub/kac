import { useState } from "react";
import type { Slice } from "../../util/memberStats";

// Adjacent slices stay easy to tell apart, including for colour-blind viewers
// (checked with the dataviz palette validator). The names and numbers are
// always printed in the legend, so no slice relies on colour alone.
const COLOURS = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];
const NOT_GIVEN_COLOUR = "#94a3b8";
const SIZE = 160;
const RADIUS = 76;
const CENTRE = SIZE / 2;

const colourFor = (slice: Slice, index: number) =>
  slice.label === "Not given"
    ? NOT_GIVEN_COLOUR
    : COLOURS[index % COLOURS.length];

const point = (fraction: number) => {
  const angle = fraction * 2 * Math.PI - Math.PI / 2;
  return [CENTRE + RADIUS * Math.cos(angle), CENTRE + RADIUS * Math.sin(angle)];
};

const percent = (count: number, total: number) =>
  total === 0 ? "0%" : `${Math.round((count / total) * 100)}%`;

export default function PieChart({ slices }: Readonly<{ slices: Slice[] }>) {
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = slices.filter((slice) => slice.count > 0);
  const total = shown.reduce((sum, slice) => sum + slice.count, 0);

  if (total === 0) {
    return <p className="!m-0 text-sm text-slate-500">No members yet.</p>;
  }

  // Where each slice starts, as a fraction of the way round the circle.
  const starts = shown.map(
    (_, index) =>
      shown.slice(0, index).reduce((sum, slice) => sum + slice.count, 0) / total
  );
  const wedges = shown.map((slice, index) => {
    const share = slice.count / total;
    const [x1, y1] = point(starts[index]);
    const [x2, y2] = point(starts[index] + share);
    const path =
      shown.length === 1
        ? null
        : `M${CENTRE} ${CENTRE}L${x1} ${y1}A${RADIUS} ${RADIUS} 0 ${share > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`;
    return { slice, index, path, colour: colourFor(slice, index) };
  });

  const active = hovered === null ? null : shown[hovered];

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <div className="relative shrink-0">
        <svg
          aria-label={shown
            .map((slice) => `${slice.label}: ${slice.count}`)
            .join(", ")}
          className="block"
          height={SIZE}
          role="img"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          width={SIZE}
        >
          {wedges.map(({ slice, index, path, colour }) => {
            const common = {
              fill: colour,
              opacity: hovered === null || hovered === index ? 1 : 0.45,
              onMouseEnter: () => setHovered(index),
              onMouseLeave: () => setHovered(null),
              stroke: "#fff",
              strokeWidth: 2,
              style: { transition: "opacity 0.15s ease" },
            };
            return path ? (
              <path key={slice.label} d={path} {...common} />
            ) : (
              <circle
                key={slice.label}
                cx={CENTRE}
                cy={CENTRE}
                r={RADIUS}
                {...common}
              />
            );
          })}
        </svg>
        {active ? (
          <div className="pointer-events-none absolute left-1/2 top-1/2 max-w-[8rem] -translate-x-1/2 -translate-y-1/2 rounded-md bg-slate-950/90 px-2 py-1 text-center text-xs font-semibold leading-tight text-white shadow">
            {active.label}
            <br />
            {active.count} · {percent(active.count, total)}
          </div>
        ) : null}
      </div>

      <ul className="m-0 flex w-full min-w-0 list-none flex-col gap-1.5 p-0">
        {wedges.map(({ slice, index, colour }) => (
          <li
            className={`flex min-w-0 items-center gap-2 rounded px-1 text-sm transition-colors ${
              hovered === index ? "bg-slate-100" : ""
            }`}
            key={slice.label}
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
          >
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 rounded-sm"
              style={{ backgroundColor: colour }}
            />
            <span
              className="min-w-0 flex-1 truncate text-slate-700"
              title={slice.label}
            >
              {slice.label}
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-slate-950">
              {slice.count}
            </span>
            <span className="w-10 shrink-0 text-right tabular-nums text-slate-500">
              {percent(slice.count, total)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
