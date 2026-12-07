import type { ReactNode } from "react";

// The top of the mascot's head with its spikes, traced from
// images/kaco-title.png. The mascot tilts its head, so it is turned level.
const HEAD_TOP =
  "M210 492C185 465 165 425 161 390C158 370 165 357 180 352C205 338 235 332 263 332C250 305 243 270 243 230V195C245 172 262 162 290 162C335 160 372 170 404 191C408 135 420 85 442 57C455 43 478 42 498 55C570 115 630 200 663 292C800 297 910 320 1002 364C1060 298 1145 240 1225 215C1255 208 1280 220 1281 248C1285 320 1272 385 1252 432C1275 433 1300 432 1320 437C1340 445 1347 460 1346 485C1345 520 1332 550 1314 576C1345 585 1375 600 1379 625C1382 665 1355 690 1314 710L1250 750H150Z";

function Horns() {
  return (
    <span className="dragon-horns" aria-hidden="true">
      <svg viewBox="150 100 1282 490">
        <path
          d={HEAD_TOP}
          transform="rotate(-11.8 700 400)"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

// The dragon's head that pops up from the top of a link when it is hovered. The
// link must come first so the styles can see it being hovered.
export default function DragonHorns({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <span className="dragon">
      {children}
      <Horns />
    </span>
  );
}
