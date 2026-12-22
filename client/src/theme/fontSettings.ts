// The fonts an admin can choose from, and which parts of the site each of the
// three font slots paints. A slot that has not been changed keeps the font the
// site was designed with.
import type { CustomFont } from "../api/fontApi";

export interface FontRole {
  id: string;
  label: string;
  hint: string;
  /** The CSS variable the site reads this font from (see @theme in common.css). */
  variable: string;
  /** The font the site uses until someone picks another. */
  original: string;
  fallback: "sans-serif" | "monospace";
}

export const FONT_ROLES: FontRole[] = [
  {
    id: "main",
    label: "Main font",
    hint: "Most of the text: headings, buttons, menus and cards",
    variable: "--font-sans",
    original: "Amaranth",
    fallback: "sans-serif",
  },
  {
    id: "small",
    label: "Small text",
    hint: "Descriptions, labels and sponsor details",
    variable: "--font-alan-sans",
    original: "Alan Sans",
    fallback: "sans-serif",
  },
  {
    id: "display",
    label: "Pixel-style headings",
    hint: 'Headings like "Our Sponsors:" on the home page',
    variable: "--font-monospace",
    original: "Bitcount Single",
    fallback: "monospace",
  },
];

export interface FontChoice {
  name: string;
  /** How the font server (Bunny Fonts) spells the name. */
  slug: string;
  /** The weights to download. Fonts with only one weight list just 400. */
  weights: string;
  kind: "sans-serif" | "serif" | "monospace" | "cursive" | "display";
}

// Every one of these is on https://fonts.bunny.net, a privacy-friendly copy of
// Google Fonts that the site already uses.
export const FONT_CHOICES: FontChoice[] = [
  {
    name: "Amaranth",
    slug: "amaranth",
    weights: "400,700",
    kind: "sans-serif",
  },
  {
    name: "Alan Sans",
    slug: "alan-sans",
    weights: "300,400",
    kind: "sans-serif",
  },
  {
    name: "Bitcount Single",
    slug: "bitcount-single",
    weights: "400,700",
    kind: "monospace",
  },
  { name: "Poppins", slug: "poppins", weights: "400,700", kind: "sans-serif" },
  {
    name: "Montserrat",
    slug: "montserrat",
    weights: "400,700",
    kind: "sans-serif",
  },
  { name: "Nunito", slug: "nunito", weights: "400,700", kind: "sans-serif" },
  {
    name: "Quicksand",
    slug: "quicksand",
    weights: "400,700",
    kind: "sans-serif",
  },
  { name: "Fredoka", slug: "fredoka", weights: "400,700", kind: "sans-serif" },
  { name: "Baloo 2", slug: "baloo-2", weights: "400,700", kind: "sans-serif" },
  { name: "DM Sans", slug: "dm-sans", weights: "400,700", kind: "sans-serif" },
  { name: "Inter", slug: "inter", weights: "400,700", kind: "sans-serif" },
  { name: "Raleway", slug: "raleway", weights: "400,700", kind: "sans-serif" },
  { name: "Lato", slug: "lato", weights: "400,700", kind: "sans-serif" },
  {
    name: "Open Sans",
    slug: "open-sans",
    weights: "400,700",
    kind: "sans-serif",
  },
  { name: "Lora", slug: "lora", weights: "400,700", kind: "serif" },
  {
    name: "Merriweather",
    slug: "merriweather",
    weights: "400,700",
    kind: "serif",
  },
  {
    name: "Playfair Display",
    slug: "playfair-display",
    weights: "400,700",
    kind: "serif",
  },
  {
    name: "Space Mono",
    slug: "space-mono",
    weights: "400,700",
    kind: "monospace",
  },
  {
    name: "Silkscreen",
    slug: "silkscreen",
    weights: "400,700",
    kind: "display",
  },
  {
    name: "Press Start 2P",
    slug: "press-start-2p",
    weights: "400",
    kind: "display",
  },
  { name: "VT323", slug: "vt323", weights: "400", kind: "monospace" },
  { name: "Bebas Neue", slug: "bebas-neue", weights: "400", kind: "display" },
  { name: "Lobster", slug: "lobster", weights: "400", kind: "cursive" },
  { name: "Pacifico", slug: "pacifico", weights: "400", kind: "cursive" },
];

/** Role id to the name of the chosen font. Roles left out keep their original. */
export type Fonts = Record<string, string>;

const byName = new Map(FONT_CHOICES.map((choice) => [choice.name, choice]));

export const fontChoice = (name: string) => byName.get(name);

// Fonts an admin uploaded. They are remembered in the browser so a saved
// choice of one can show on the very first paint.
const CUSTOM_CACHE_KEY = "kac-site-custom-fonts";
const FORMATS = new Set(["woff2", "woff", "truetype", "opentype"]);

function readCustomCache(): CustomFont[] {
  try {
    const list: unknown = JSON.parse(
      localStorage.getItem(CUSTOM_CACHE_KEY) ?? "[]"
    );
    if (!Array.isArray(list)) return [];
    return list.filter(
      (font): font is CustomFont =>
        !!font &&
        typeof font.id === "string" &&
        /^[a-f0-9]{24}$/i.test(font.id) &&
        typeof font.name === "string" &&
        /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/.test(font.name) &&
        FORMATS.has(font.format)
    );
  } catch {
    return [];
  }
}

let customFonts: CustomFont[] = readCustomCache();

export const getKnownCustomFonts = () => customFonts;

export const customFontByName = (name: string) =>
  customFonts.find((font) => font.name === name);

export function setKnownCustomFonts(list: CustomFont[]) {
  customFonts = list;
  try {
    localStorage.setItem(CUSTOM_CACHE_KEY, JSON.stringify(list));
  } catch {
    // Storage can be blocked; the list is fetched again next visit.
  }
}

/** The address a custom font file is served from. */
export const customFontUrl = (font: CustomFont) => `/api/fonts/${font.id}/file`;

/** The CSS font-family value for a font, with a safe fallback. */
export function fontFamily(name: string, role: FontRole): string {
  const kind = byName.get(name)?.kind;
  const fallback =
    kind === "serif"
      ? "serif"
      : kind === "cursive"
        ? "cursive"
        : kind === "monospace"
          ? "monospace"
          : role.fallback;
  return `"${name}", ${fallback}`;
}

/** Keeps only roles and fonts that exist, so a bad value can never reach CSS. */
export function parseFonts(raw: unknown): Fonts {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== "object") return {};

  const fonts: Fonts = {};
  for (const role of FONT_ROLES) {
    const name = (value as Record<string, unknown>)[role.id];
    if (
      typeof name === "string" &&
      (byName.has(name) || customFontByName(name)) &&
      name !== role.original
    ) {
      fonts[role.id] = name;
    }
  }
  return fonts;
}

/** The address of the stylesheet that downloads a font. */
export const fontStylesheet = (choice: FontChoice) =>
  `https://fonts.bunny.net/css?family=${choice.slug}:${choice.weights}&display=swap`;

/** The CSS that points each changed slot at its chosen font. */
export function fontCss(fonts: Fonts): string {
  const lines = FONT_ROLES.filter((role) => fonts[role.id]).map(
    (role) => `${role.variable}: ${fontFamily(fonts[role.id], role)};`
  );
  return lines.length ? `:root {\n  ${lines.join("\n  ")}\n}` : "";
}

/**
 * @font-face rules for the uploaded fonts in use. The browser only downloads
 * a file once some text actually uses it. Names and ids are checked above, so
 * nothing here can break out of the CSS.
 */
export function customFontFaceCss(names: Iterable<string>): string {
  const rules: string[] = [];
  for (const name of new Set(names)) {
    const font = customFontByName(name);
    if (!font) continue;
    // A weight range stops the browser from faking bold or light on top.
    rules.push(
      `@font-face { font-family: "${font.name}"; src: url("${customFontUrl(font)}") format("${font.format}"); font-weight: 100 900; font-display: swap; }`
    );
  }
  return rules.join("\n");
}
