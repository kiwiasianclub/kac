// Copies the sponsors listed on the club's old Google Sites page into this site.
// It is a one-off: once they are in (and before the domain moves, after which
// the old page is gone from that address) this file can be deleted.
import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { s3Client, s3BucketName } from "../config/aws";
import { Image } from "../model/image";
import { Sponsor } from "../model/sponsors";

const OLD_SPONSORS_URL = "https://www.kiwiasianclub.com/sponsors";
const BATCH_SIZE = 8; // small enough that each request finishes quickly

type Category = "cbd" | "newmarket" | "other";

export interface OldSponsor {
  name: string;
  description: string;
  category: Category;
  logoUrl: string;
}

// The old page writes names in capitals. These need more than "Title Case",
// or were misspelt there.
const NAMES: Record<string, string> = {
  "BBQ CHICKEN": "BBQ Chicken",
  "GAMEON ARCADE": "GameOn Arcade",
  "GAO ASIAN FUSION": "GAO Asian Fusion",
  "CROCHET N FLOWERS": "Crochet n Flowers",
  "GREAT ESACPE": "Great Escape",
  "HAUS OF GELATO": "Haus of Gelato",
  "IPPONDO (CBD)": "Ippondo (CBD)",
  OBAR: "OBar",
  "ONQ MINI GOLF": "ONQ Mini Golf",
  "RAIDED NZ": "Raided NZ",
};

const TYPOS: [RegExp, string][] = [
  [/Wellesly/g, "Wellesley"],
  [/JEWELLRY/g, "JEWELLERY"],
];

const SOCIAL_ICONS = ["Instagram", "Facebook", "Link", "TikTok", "Email"];

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

const decode = (value: string) =>
  value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] !== "#") return ENTITIES[entity.toLowerCase()] ?? match;
    return String.fromCodePoint(
      entity[1].toLowerCase() === "x"
        ? parseInt(entity.slice(2), 16)
        : Number(entity.slice(1))
    );
  });

const textOf = (html: string) =>
  decode(html.replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();

const attribute = (tag: string, name: string) =>
  decode(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? "");

const tidyName = (name: string) => {
  const plain = name.replace(/’/g, "'");
  return (
    NAMES[plain.toUpperCase()] ??
    plain
      .toLowerCase()
      .replace(
        /(^|[\s(-])([a-z])/g,
        (_, before: string, letter: string) => before + letter.toUpperCase()
      )
  );
};

// Each sponsor on the page is its logo, then the name, offer and address.
export const parseSponsorPage = (html: string): OldSponsor[] => {
  const parts = /<h2\b[\s\S]*?<\/h2>|<img\b[^>]*>|<p\b[^>]*>[\s\S]*?<\/p>/g;
  const found: { category: Category; logoUrl: string; lines: string[] }[] = [];
  let category: Category | null = null;
  let current: (typeof found)[number] | null = null;

  for (let part = parts.exec(html); part; part = parts.exec(html)) {
    const tag = part[0];

    if (tag.startsWith("<h2")) {
      const heading = textOf(tag);
      category = /CBD Sponsors/i.test(heading)
        ? "cbd"
        : /Newmarket Sponsors/i.test(heading)
          ? "newmarket"
          : /Other Sponsors/i.test(heading)
            ? "other"
            : null; // past the sponsor lists
      current = null;
    } else if (tag.startsWith("<img")) {
      if (!category || SOCIAL_ICONS.includes(attribute(tag, "alt"))) continue;
      const logoUrl = attribute(tag, "src");
      // Only ever download from Google's image host.
      if (!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(logoUrl)) {
        continue;
      }
      current = { category, logoUrl, lines: [] };
      found.push(current);
    } else if (current) {
      const line = textOf(tag);
      if (line) current.lines.push(line);
    }
  }

  return found
    .filter((entry) => entry.lines.length > 1)
    .map(({ category, logoUrl, lines }) => ({
      name: tidyName(lines[0]),
      description: TYPOS.reduce(
        (text, [typo, fix]) => text.replace(typo, fix),
        lines.slice(1).join("\n")
      ),
      category,
      logoUrl,
    }));
};

// Must match the tag the sponsor pages look logos up by.
const logoTag = (name: string) =>
  `sponsor-${name.toLowerCase().replace(/\s+/g, "-")}`;

const addLogo = async ({ name, logoUrl }: OldSponsor) => {
  const tag = logoTag(name);
  // Two branches of one business share a logo.
  if (await Image.exists({ tag, galleryKey: false })) return;

  const response = await fetch(logoUrl, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Logo download got ${response.status}`);

  const { data, info } = await sharp(Buffer.from(await response.arrayBuffer()))
    .rotate()
    .resize({
      width: 600,
      height: 600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  const s3Key = `images/${randomUUID()}.webp`;

  await s3Client.send(
    new PutObjectCommand({
      Bucket: s3BucketName,
      Key: s3Key,
      Body: data,
      ContentType: "image/webp",
    })
  );
  await Image.create({
    originalName: `${tag}.webp`,
    mimeType: "image/webp",
    size: data.length,
    width: info.width,
    height: info.height,
    s3Key,
    bucket: s3BucketName,
    tag,
    copiesMade: true, // already small enough
  });
};

// One name can be listed twice (two branches), so count them. Matching on the
// category as well would add a sponsor again once an admin had moved it.
const keysOf = (sponsors: { name: string }[]) => {
  const seen = new Map<string, number>();
  return sponsors.map(({ name }) => {
    const lower = name.toLowerCase();
    const count = seen.get(lower) ?? 0;
    seen.set(lower, count + 1);
    return `${lower}#${count}`;
  });
};

// Adds the next few sponsors that aren't on this site yet. `skip` holds the
// ones that already failed, so the caller can keep asking until none remain.
export const importSponsorBatch = async (skip: string[]) => {
  const response = await fetch(OLD_SPONSORS_URL, {
    signal: AbortSignal.timeout(20000),
  });
  const listed = response.ok ? parseSponsorPage(await response.text()) : [];
  if (listed.length === 0) return null;

  const existing = await Sponsor.find().lean();
  const done = new Set([...keysOf(existing), ...skip]);
  const listedKeys = keysOf(listed);
  const pending = listed
    .map((sponsor, index) => ({ sponsor, key: listedKeys[index] }))
    .filter(({ key }) => !done.has(key));
  const failed: { key: string; name: string }[] = [];
  let added = 0;

  for (const { sponsor, key } of pending.slice(0, BATCH_SIZE)) {
    try {
      await addLogo(sponsor);
      const { name, description, category } = sponsor;
      await Sponsor.create({ name, description, category });
      added += 1;
    } catch (error) {
      console.error(`Could not import ${sponsor.name}:`, error);
      failed.push({ key, name: sponsor.name });
    }
  }

  return {
    total: listed.length,
    added,
    failed,
    remaining: Math.max(0, pending.length - BATCH_SIZE),
  };
};
