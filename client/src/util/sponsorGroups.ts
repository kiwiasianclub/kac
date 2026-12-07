// The filter chips, location tabs and area headings on the Sponsors page.
import type { Sponsor, SponsorKind, SponsorLocation } from "./sponsors";

export const SPONSOR_KINDS: { value: SponsorKind; label: string }[] = [
  { value: "food", label: "Food and drink" },
  { value: "entertainment", label: "Entertainment" },
  { value: "clothing", label: "Clothing and accessories" },
  { value: "beauty", label: "Health and beauty" },
  { value: "misc", label: "Misc" },
];

export const SPONSOR_LOCATIONS: { value: SponsorLocation; label: string }[] = [
  { value: "cbd", label: "CBD" },
  { value: "wider", label: "Wider Auckland" },
  { value: "other", label: "Other" },
];

// Headings within each tab, in the order shown. Admins can also type new ones.
export const SPONSOR_AREAS: Record<SponsorLocation, string[]> = {
  cbd: ["High St & Lorne St", "Queen St", "Chancery Square", "Additional CBD"],
  wider: [
    "Newmarket",
    "North Shore",
    "Central Auckland",
    "West Auckland",
    "East Auckland",
    "South Auckland",
  ],
  other: ["Online", "Stall / Popup", "Other"],
};

export const areaHeading = (location: SponsorLocation, area: string) =>
  location === "cbd" && SPONSOR_AREAS.cbd.slice(0, 3).includes(area)
    ? `${area}, CBD`
    : area;

// Suburbs found in addresses. Order matters: "Manukau Rd" is in Royal Oak, so
// central has to be looked for before South Auckland's "Manukau".
const SUBURBS: [RegExp, string][] = [
  [/newmarket/, "Newmarket"],
  [
    /albany|hillcrest|wairau|takapuna|northcote|glenfield|browns bay|devonport|milford|north shore/,
    "North Shore",
  ],
  [/westgate|henderson|new lynn|massey|te atatu/, "West Auckland"],
  [/botany|howick|pakuranga|flat bush/, "East Auckland"],
  [
    /royal oak|epsom|manukau r|mt eden|mount eden|parnell|ponsonby|onehunga|kingsland|grey lynn/,
    "Central Auckland",
  ],
  [/manukau|papatoetoe|manurewa|otahuhu|takanini|papakura/, "South Auckland"],
];

const CBD_STREETS: [RegExp, string][] = [
  [/\b(high|lorne) st/, "High St & Lorne St"],
  [/queen st/, "Queen St"],
  [/chancery/, "Chancery Square"],
];

const firstMatch = (list: [RegExp, string][], text: string) =>
  list.find(([pattern]) => pattern.test(text))?.[1];

type Placed = { location: SponsorLocation; area: string };

// Where a sponsor is listed. A saved area always wins; sponsors saved before
// areas existed are placed by the address in their description.
export function sponsorPlace({
  category,
  area,
  description,
}: Pick<Sponsor, "category" | "area" | "description">): Placed {
  const location = category === "newmarket" ? "wider" : category;
  if (area) return { location, area };
  if (category === "newmarket") return { location, area: "Newmarket" };

  const text = description.toLowerCase();
  if (location === "cbd") {
    return {
      location,
      area: firstMatch(CBD_STREETS, text) ?? "Additional CBD",
    };
  }

  const suburb = firstMatch(SUBURBS, text);
  if (suburb) return { location: "wider", area: suburb };
  if (location === "wider") return { location, area: "Elsewhere" };
  if (/pop[ -]?up|stall/.test(text)) {
    return { location, area: "Stall / Popup" };
  }
  return { location, area: /\bonline\b/.test(text) ? "Online" : "Other" };
}

// A first guess for the sponsors brought over from the old website, which had
// no kinds. Saving a sponsor in the edit form replaces the guess.
const STARTING_KINDS: Record<SponsorKind, string[]> = {
  food: [
    "bake my day",
    "bannsang",
    "bbq chicken",
    "bella bakes",
    "chahalo",
    "chubby boy",
    "dosirock",
    "fankery",
    "fifi's gelato",
    "gao asian fusion",
    "haus of gelato",
    "john barleycorn's taphouse",
    "kkang",
    "kompass coffee",
    "kumi desserts",
    "mai matcha",
    "meeso",
    "mermaid cafe",
    "nahm",
    "nene chicken",
    "obar",
    "oh my croffle",
    "pastkatsu",
    "patch cafe",
    "pocha",
    "sal's pizza",
    "seoul night",
    "sip'n chill",
    "ssamjang",
    "sugar bae",
    "sumthin dumplin",
    "tea talk",
    "teaser",
    "the don",
    "the proper pizza company",
    "the takashi japanese kitchen",
    "tsujiri",
    "two guys chicken",
    "vagabond",
    "wafflers & more",
    "wucha",
    "yogo bay",
    "yoshizawa",
    "yuan taste",
  ],
  entertainment: [
    "afterlife billiards",
    "escape masters",
    "gameon arcade",
    "great escape",
    "metrolanes",
    "northern rocks",
    "onq mini golf",
  ],
  clothing: ["raided nz"],
  beauty: [
    "40° foot massage",
    "anytime fitness",
    "face wash bear",
    "paris nails & beauty",
    "starry tattoo & piercing",
    "the cosmetic store",
    "wild child tattoo",
  ],
  misc: [
    "amai house",
    "cheeky chic",
    "crochet n flowers",
    "ippondo (cbd)",
    "mokki",
    "panda",
    "rabtu's florist",
    "size gift shop",
    "t-mark",
    "the shelf",
  ],
};

export function sponsorKind({
  name,
  kind,
}: Pick<Sponsor, "name" | "kind">): SponsorKind {
  if (kind) return kind;
  const lower = name.toLowerCase().replace(/’/g, "'");
  const guess = SPONSOR_KINDS.find(({ value }) =>
    STARTING_KINDS[value].includes(lower)
  );
  return guess?.value ?? "misc";
}

// The area headings for a tab: the usual ones first, then any typed in.
export function areasFor(location: SponsorLocation, sponsors: Sponsor[]) {
  const usual = SPONSOR_AREAS[location];
  const added = sponsors
    .map(sponsorPlace)
    .filter((place) => place.location === location)
    .map((place) => place.area)
    .filter((area) => !usual.includes(area));
  return [...usual, ...[...new Set(added)].sort((a, b) => a.localeCompare(b))];
}
