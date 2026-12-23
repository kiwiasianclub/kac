// Every colour an admin can change, and which parts of the site it paints.
// A setting that has not been changed adds no CSS, so the site looks exactly as
// designed until someone picks a colour.

/** The six colours the design is built from (see @theme in common.css). */
export const PALETTE = {
  "yellow-light": "#faf3d1",
  "yellow-medium": "#f5df86",
  "yellow-dark": "#f2b719",
  "blue-medium": "#0b2d4a",
  "blue-light": "#14385e",
  "grey-medium": "#5a7388",
} as const;

type PaletteName = keyof typeof PALETTE;

/** `$` in a value is replaced with the chosen colour. */
interface Rule {
  selector: string;
  styles: Record<string, string>;
  media?: string;
}

export interface ColourSetting {
  id: string;
  label: string;
  /** What it looks like when unchanged: a palette name or a hex code. */
  fallback: PaletteName | `#${string}`;
  rules: Rule[];
}

export interface ColourGroup {
  name: string;
  hint?: string;
  settings: ColourSetting[];
}

const DESKTOP = "(min-width: 64rem)";
const PHONE = "(max-width: 63.999rem)";

const rule = (
  selector: string,
  styles: Record<string, string>,
  media?: string
): Rule => ({ selector, styles, media });

const setting = (
  id: string,
  label: string,
  fallback: ColourSetting["fallback"],
  ...rules: Rule[]
): ColourSetting => ({ id, label, fallback, rules });

const background = (selector: string) =>
  rule(selector, { "background-color": "$" });
const text = (selector: string) => rule(selector, { color: "$" });
const shadow = (selector: string, offset: string, media?: string) =>
  rule(selector, { "box-shadow": `${offset} $` }, media);

// The yellow pill buttons used around the site. The profile button in the top
// bar has its own setting.
const BUTTONS = [
  ".button:not(.header-profile-trigger)",
  ".shadow-reveal-button",
  ".pill-button",
  ".events-more-button",
  ".events-pill-button:not(.events-pill-button--outline):not(.events-pill-button--danger)",
];
const buttons = (suffix: string) =>
  BUTTONS.map((button) => `${button}${suffix}`).join(",");
const RESTING = ":not(:hover):not(:focus-visible)";

export const COLOUR_GROUPS: ColourGroup[] = [
  {
    name: "Theme colours",
    hint: "Changes a colour everywhere it is used. The sections below override single parts.",
    settings: (
      [
        ["yellow-light", "Cream"],
        ["yellow-medium", "Pale yellow"],
        ["yellow-dark", "Gold"],
        ["blue-medium", "Navy"],
        ["blue-light", "Lighter navy"],
        ["grey-medium", "Grey blue"],
      ] as const
    ).map(([name, label]) =>
      setting(
        `theme-${name}`,
        label,
        name,
        rule(":root", { [`--color-${name}`]: "$" })
      )
    ),
  },
  {
    name: "Whole site",
    settings: [
      setting(
        "page-bg",
        "Page background",
        "yellow-light",
        // On phones the What We Do section is see-through, so leave it be.
        rule('[data-c="wwd-section"]', { "background-color": "$" }, DESKTOP),
        background(
          "html, body, .section.bg-yellow-light:not([data-c='wwd-section']), [data-c='event-page'], .instagram, .events-page, .sponsors-page, .sponsors-marquee-track-wrap, .faq-container, .about-page, .past-event-page, .min-h-screen.bg-yellow-light"
        )
      ),
      setting(
        "page-text",
        "Normal text",
        "blue-medium",
        text(
          "body, .instagram, .events-page, .faq-container, .about-page, .past-event-page"
        )
      ),
      setting(
        "headings",
        "Headings",
        "blue-medium",
        text(
          '[data-c="heading"], .page-title, .page-title-heading, .instagram__title, .events-section-title, .exec-role-title, .past-event-title, .sponsors-section-title'
        )
      ),
    ],
  },
  {
    name: "Buttons",
    settings: [
      setting(
        "button-bg",
        "Button",
        "yellow-dark",
        background(buttons("")),
        background('[data-c="event-button"]:not(:hover):not(:active)')
      ),
      setting(
        "button-text",
        "Button text",
        "blue-medium",
        text(buttons(RESTING)),
        text('[data-c="event-button"]:not(:hover):not(:active)')
      ),
      setting(
        "button-shadow",
        "Button shadow",
        "yellow-medium",
        shadow(buttons(RESTING), "0.2rem 0.2rem")
      ),
      setting(
        "button-hover-bg",
        "Button hover fill",
        "blue-medium",
        background(buttons("::before"))
      ),
      setting(
        "button-hover-text",
        "Button hover text",
        "yellow-light",
        text(`${buttons(":hover")}, ${buttons(":focus-visible")}`)
      ),
    ],
  },
  {
    name: "Top bar",
    settings: [
      setting(
        "header-bg",
        "Top bar background",
        "yellow-light",
        background(".header")
      ),
      setting(
        "header-name",
        "Club name beside logo",
        "blue-medium",
        text('[data-c="club-name"] p')
      ),
      setting(
        "nav-bg",
        "Menu bar",
        "yellow-medium",
        background('[data-c="nav-bar"]')
      ),
      setting(
        "nav-pill",
        "Selected page highlight",
        "yellow-dark",
        background("[data-nav-pill]")
      ),
      setting(
        "nav-hover",
        "Hover highlight",
        "yellow-dark",
        rule("[data-nav-hover]", {
          "background-color": "color-mix(in srgb, $ 35%, transparent)",
        })
      ),
      setting(
        "nav-text",
        "Menu text",
        "blue-medium",
        text('[data-c="nav-bar"] a')
      ),
      setting(
        "header-join-bg",
        "Join KAC button",
        "yellow-dark",
        background('[data-c="header-join"]:not(:hover)'),
        // The label turns this colour while the button is hovered.
        text('[data-c="header-join"]:hover')
      ),
      setting(
        "header-join-text",
        "Join KAC button text",
        "blue-medium",
        text('[data-c="header-join"]:not(:hover)')
      ),
      setting(
        "header-join-wings",
        "Join KAC button horns",
        "blue-medium",
        text(".dragon-horns")
      ),
      setting(
        "profile-bg",
        "Profile button",
        "yellow-dark",
        background(".header-profile-trigger")
      ),
      setting(
        "profile-menu-bg",
        "Profile drop-down",
        "#ffffff",
        background(".header-profile-menu")
      ),
      setting(
        "profile-menu-text",
        "Profile drop-down text",
        "blue-medium",
        text(".header-profile-menu-item")
      ),
    ],
  },
  {
    name: "Phone menu",
    settings: [
      setting(
        "drawer-bg",
        "Menu panel",
        "yellow-dark",
        background('[data-c="phone-menu"]')
      ),
      setting(
        "drawer-selected",
        "Selected page highlight",
        "yellow-medium",
        background('[data-c="phone-menu"] .bg-yellow-medium')
      ),
      setting(
        "drawer-text",
        "Menu text",
        "blue-medium",
        text(
          '[data-c="phone-menu"] :is(nav span, div > a:not(.button-navy), div > button)'
        )
      ),
      setting(
        "menu-icon",
        "Menu icon",
        "blue-medium",
        text(".header .header-menu-toggle")
      ),
    ],
  },
  {
    name: "Home: welcome",
    settings: [
      setting(
        "hero-welcome",
        "“Welcome to”",
        "blue-medium",
        text('[data-c="hero-welcome"]')
      ),
      setting(
        "hero-initials",
        "First letters (K, A, C)",
        "blue-medium",
        text('[data-c="hero-title"] h1.text-blue-medium')
      ),
      setting(
        "hero-letters",
        "Other letters",
        "blue-light",
        text('[data-c="hero-title"] h1.text-blue-light')
      ),
      setting(
        "scroll-hint",
        "Scroll Down arrow",
        "blue-medium",
        text('[data-c="scroll-hint"]')
      ),
    ],
  },
  {
    name: "Home: What We Do",
    settings: [
      setting(
        "wwd-bg",
        "Box",
        "yellow-dark",
        background('[data-c="wwd-card"]')
      ),
      setting(
        "wwd-shadow",
        "Box shadow",
        "yellow-medium",
        shadow('[data-c="wwd-card"]', "10px 10px", DESKTOP),
        shadow('[data-c="wwd-card"]', "5px 5px", PHONE)
      ),
      setting(
        "wwd-text",
        "Text",
        "blue-medium",
        text('[data-c="wwd-card"], [data-c="wwd-card"] :is(h2, p)')
      ),
      setting(
        "wwd-link-bg",
        "Learn More button",
        "blue-medium",
        background('[data-c="wwd-link"]')
      ),
      setting(
        "wwd-link-text",
        "Learn More text",
        "yellow-light",
        text('[data-c="wwd-link"]')
      ),
    ],
  },
  {
    name: "Home: recent events",
    settings: [
      setting(
        "slide-bg",
        "Photo frame",
        "#ffffff",
        background('[data-c="slide-card"]')
      ),
      setting(
        "slide-text",
        "Photo title",
        "blue-medium",
        text('[data-c="slide-card"] h3')
      ),
      setting(
        "slide-arrows",
        "Arrows",
        "blue-medium",
        rule('[data-c="slide-arrow"]', { stroke: "$" })
      ),
      setting(
        "slide-dots",
        "Dots (phones)",
        "blue-medium",
        rule(".slider-dot", {
          "background-color": "color-mix(in srgb, $ 30%, transparent)",
        }),
        background(".slider-dot.is-active")
      ),
    ],
  },
  {
    name: "Sponsor logos and Instagram",
    settings: [
      setting(
        "logo-card-bg",
        "Sponsor logo box",
        "#ffffff",
        background('[data-c="sponsor-card"], .sponsors-marquee-card')
      ),
      setting(
        "logo-card-shadow",
        "Sponsor logo shadow",
        "yellow-medium",
        shadow('[data-c="sponsor-card"], .sponsors-marquee-card', "5px 5px 0")
      ),
      setting(
        "logo-hover-bg",
        "Sponsor hover cover",
        "blue-medium",
        rule('[data-c="sponsor-hover"]', {
          "background-color": "color-mix(in srgb, $ 85%, transparent)",
        })
      ),
      setting(
        "logo-hover-text",
        "Sponsor hover text",
        "#ffffff",
        text('[data-c="sponsor-hover"] p')
      ),
      setting(
        "logo-name",
        "Sponsor name",
        "blue-medium",
        text('[data-c="sponsor-name"]')
      ),
      setting(
        "instagram-shadow",
        "Instagram photo shadow",
        "yellow-medium",
        shadow(".instagram__grid a", "3px 3px 0")
      ),
    ],
  },
  {
    name: "Sponsors page",
    settings: [
      setting(
        "search-border",
        "Search box outline",
        "yellow-dark",
        rule(".sponsors-search-input", { "border-color": "$" })
      ),
      setting(
        "chip-border",
        "Category chip outline",
        "yellow-dark",
        rule(".sponsors-chip", { "border-color": "$" })
      ),
      setting(
        "chip-active",
        "Selected chip",
        "yellow-dark",
        background('.sponsors-chip[aria-pressed="true"]')
      ),
      setting("chip-text", "Chip text", "blue-medium", text(".sponsors-chip")),
      setting(
        "tabs-active",
        "Selected tab underline",
        "yellow-dark",
        background(".sponsors-tab-pill")
      ),
      setting(
        "tabs-text",
        "Tab text",
        "blue-medium",
        text(".sponsors-tab-button")
      ),
      setting(
        "tabs-line",
        "Line under tabs",
        "yellow-medium",
        rule(".sponsors-tabs", { "border-bottom-color": "$" })
      ),
      setting(
        "sponsors-line",
        "Line under headings",
        "yellow-dark",
        rule(".sponsors-section-title", { "border-bottom-color": "$" })
      ),
      setting(
        "membership-card-border",
        "Membership card outline",
        "#ffffff",
        rule(".membership-card-frame", { "border-color": "$" })
      ),
    ],
  },
  {
    name: "Events page",
    settings: [
      setting(
        "filter-bg",
        "Filter buttons",
        "yellow-medium",
        background(".events-filter-button:not(.is-active)")
      ),
      setting(
        "filter-active",
        "Selected filter",
        "yellow-dark",
        background(".events-filter-button.is-active")
      ),
      setting(
        "filter-text",
        "Filter text",
        "blue-medium",
        text(".events-filter-button")
      ),
      setting(
        "events-line",
        "Divider line",
        "yellow-dark",
        background(".events-section-divider")
      ),
      setting(
        "feature-shadow",
        "Upcoming photo shadow",
        "yellow-medium",
        shadow(".events-feature-image", "0.55rem 0.55rem 0")
      ),
      setting(
        "past-bg",
        "Past event box",
        "yellow-dark",
        rule(".events-past-card", {
          "--past-card-bg": "$",
          "background-color": "$",
        })
      ),
      setting(
        "past-shadow",
        "Past event shadow",
        "yellow-medium",
        shadow(".events-past-card", "0.75rem 0.75rem 0")
      ),
      setting(
        "events-text",
        "Event titles and dates",
        "blue-medium",
        text(".events-card-eyebrow, .events-feature-title, .events-past-title")
      ),
      setting(
        "gallery-button-bg",
        "Gallery “more” button",
        "blue-medium",
        background(".past-event-more-button")
      ),
      setting(
        "gallery-button-text",
        "Gallery “more” text",
        "#ffffff",
        text(".past-event-more-button")
      ),
    ],
  },
  {
    name: "Single event page",
    settings: [
      setting(
        "detail-card",
        "Sign-up box",
        "#ffffff",
        background('[data-c="signup-card"]')
      ),
      setting(
        "detail-shadow",
        "Box shadow",
        "yellow-medium",
        shadow('[data-c="signup-card"]', "8px 8px", DESKTOP),
        shadow('[data-c="signup-card"]', "6px 6px", PHONE)
      ),
      setting(
        "detail-text",
        "Box text",
        "blue-medium",
        text(
          '[data-c="signup-card"], [data-c="signup-card"] :is(p, h2, h3, h5, label)'
        )
      ),
      setting(
        "detail-lines",
        "Underlines",
        "yellow-dark",
        rule(
          '[data-c="signup-card"] :is(.border-b-yellow-dark, .border-yellow-dark)',
          { "border-color": "$" }
        )
      ),
    ],
  },
  {
    name: "Page banners",
    settings: [
      setting(
        "banner-events",
        "Events",
        "#f2b719",
        background(".page-banner--events")
      ),
      setting(
        "banner-sponsors",
        "Sponsors",
        "#f7a58b",
        background(".page-banner--sponsors")
      ),
      setting("banner-faq", "FAQ", "#8fd3e8", background(".page-banner--faq")),
      setting(
        "banner-contact",
        "Contact",
        "#b7dfa0",
        background(".page-banner--contact")
      ),
    ],
  },
  {
    name: "About page",
    settings: [
      setting(
        "about-line",
        "Line beside the About text",
        "#fecb3f",
        rule(".about-hero__text", { "border-left-color": "$" })
      ),
      setting(
        "exec-card",
        "Team card",
        "#f2f2f2",
        background(".executive-card__top")
      ),
      setting(
        "exec-shadow",
        "Team card shadow",
        "yellow-medium",
        shadow(".executive-card__top", "10px 10px 0", DESKTOP),
        shadow(".executive-card__top", "6px 6px 0", PHONE)
      ),
      setting(
        "exec-photo",
        "Behind the photo",
        "blue-medium",
        background(".executive-card__media")
      ),
      setting(
        "exec-text",
        "Name and role",
        "blue-medium",
        text(".executive-card__identity")
      ),
      setting(
        "exec-popup",
        "Pop-up background",
        "yellow-dark",
        background(".exec-preview-dialog")
      ),
      setting(
        "exec-popup-text",
        "Pop-up text",
        "blue-medium",
        text(
          ".exec-preview-dialog__layout, .exec-preview-dialog__layout :is(h3, h4, p), .exec-preview-dialog__close"
        )
      ),
    ],
  },
  {
    name: "Contact page",
    settings: [
      setting(
        "contact-bg",
        "Form box",
        "#ffffff",
        background('[data-c="contact-card"]')
      ),
      setting(
        "contact-shadow",
        "Form box shadow",
        "yellow-medium",
        shadow('[data-c="contact-card"]', "8px 8px")
      ),
      setting(
        "contact-text",
        "Form text",
        "blue-medium",
        text(
          '[data-c="contact-card"] :is(p:not(.form-error), label, input, textarea)'
        )
      ),
      setting(
        "contact-lines",
        "Underlines",
        "yellow-dark",
        rule(".contact-underline-input", { "border-bottom-color": "$" })
      ),
      setting(
        "contact-chip",
        "“Required” label",
        "yellow-light",
        background(".contact-required-chip")
      ),
    ],
  },
  {
    name: "FAQ page",
    settings: [
      setting("faq-bg", "Questions box", "#ffffff", background(".faq-list")),
      setting(
        "faq-shadow",
        "Box shadow",
        "yellow-medium",
        shadow(".faq-list", "8px 8px 0")
      ),
      setting(
        "faq-text",
        "Questions and answers",
        "blue-medium",
        text(".faq-item")
      ),
      setting(
        "faq-lines",
        "Dividers",
        "yellow-dark",
        rule(".faq-item", { "border-bottom-color": "$" })
      ),
    ],
  },
  {
    name: "Join page",
    settings: [
      setting(
        "join-bg",
        "Page background",
        "yellow-light",
        background(".join-page")
      ),
      setting(
        "join-banner",
        "Top banner",
        "blue-medium",
        background(".join-banner")
      ),
      setting(
        "join-banner-text",
        "Banner text",
        "yellow-light",
        text(".join-title, .join-subtitle, .join-home")
      ),
      setting("join-card", "Form box", "#ffffff", background(".join-card")),
      setting(
        "join-text",
        "Form text",
        "blue-medium",
        text(".join-card, .join-card .join-control")
      ),
      setting(
        "join-line",
        "Line under headings",
        "yellow-dark",
        rule(".join-card .join-heading", { "border-bottom-color": "$" })
      ),
      setting(
        "join-button",
        "Submit button",
        "blue-medium",
        background(".join-submit:not(:hover)")
      ),
      setting(
        "join-button-text",
        "Submit button text",
        "yellow-light",
        text(".join-submit:not(:hover)")
      ),
    ],
  },
  {
    name: "Profile page",
    settings: [
      setting(
        "profile-box",
        "Boxes",
        "#ffffff",
        background('[data-c="profile-card"]')
      ),
      setting(
        "profile-shadow",
        "Box shadow",
        "yellow-medium",
        shadow('[data-c="profile-card"]', "6px 6px 0")
      ),
      setting(
        "profile-text",
        "Text",
        "blue-medium",
        text(
          '[data-c="profile-card"], [data-c="profile-card"] :is(h2, h3, .join-form)'
        )
      ),
    ],
  },
  {
    name: "Footer",
    settings: [
      setting("footer-bg", "Background", "yellow-dark", background(".footer")),
      setting(
        "footer-headings",
        "Headings",
        "blue-medium",
        text(".footer-column h3")
      ),
      setting(
        "footer-links",
        "Links",
        "#062c54",
        text(".footer-column a:not(.footer-social-circle)")
      ),
      setting(
        "footer-circle",
        "Social circles",
        "#ffffff",
        background(".footer-social-circle:not(:hover)")
      ),
      setting(
        "footer-icon",
        "Social icons",
        "blue-medium",
        text(".footer-column a.footer-social-circle")
      ),
      setting(
        "footer-circle-hover",
        "Social circle hover",
        "yellow-medium",
        background(".footer-column a.footer-social-circle:hover")
      ),
      setting(
        "footer-line",
        "Divider line",
        "#ffffff",
        rule(".footer-bottom", { "border-top-color": "$" })
      ),
      setting(
        "footer-bottom",
        "Bottom logo and ©",
        "blue-medium",
        text(".footer-bottom")
      ),
    ],
  },
];

export const ALL_SETTINGS = COLOUR_GROUPS.flatMap((group) => group.settings);

/** Chosen colours by setting id. Settings left alone are simply absent. */
export type Colours = Record<string, string>;

/** "#abc", "abc123" and so on become "#rrggbb"; anything else is null. */
export function normaliseHex(value: string): string | null {
  const digits = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(digits)) {
    return `#${[...digits].map((digit) => digit + digit).join("")}`;
  }
  return /^[0-9a-f]{6}$/.test(digits) ? `#${digits}` : null;
}

/** Reads saved colours, dropping anything unknown or not a hex code. */
export function parseColours(content: unknown): Colours {
  let parsed: unknown = content;
  if (typeof content === "string") {
    try {
      parsed = JSON.parse(content);
    } catch {
      return {};
    }
  }
  if (typeof parsed !== "object" || parsed === null) return {};

  const colours: Colours = {};
  for (const { id } of ALL_SETTINGS) {
    const value = (parsed as Record<string, unknown>)[id];
    const hex = typeof value === "string" ? normaliseHex(value) : null;
    if (hex) colours[id] = hex;
  }
  return colours;
}

/** The colour a setting shows right now. */
export function currentColour(setting: ColourSetting, colours: Colours) {
  if (colours[setting.id]) return colours[setting.id];
  const { fallback } = setting;
  if (fallback.startsWith("#")) return fallback;
  return colours[`theme-${fallback}`] ?? PALETTE[fallback as PaletteName];
}

export function colourCss(colours: Colours): string {
  const rules = ALL_SETTINGS.filter(({ id }) => colours[id])
    .flatMap(({ id, rules }) =>
      rules.map(({ selector, styles, media }) => {
        const body = Object.entries(styles)
          .map(
            ([property, value]) =>
              `${property}:${value.replace("$", colours[id])} !important`
          )
          .join(";");
        const css = `${selector}{${body}}`;
        return media ? `@media ${media}{${css}}` : css;
      })
    )
    .join("\n");
  // !important in the first layer of the page outranks everything else,
  // including Tailwind classes that end in "!".
  return rules ? `@layer site-colours {\n${rules}\n}` : "";
}
