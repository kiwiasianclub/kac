import type { RequestHandler } from "express";
import multer from "multer";
import { Font } from "../model/font";

const MAX_FONT_BYTES = 3 * 1024 * 1024;
const MAX_FONTS = 20;
// Letters, numbers, spaces and hyphens; this ends up inside CSS.
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{0,39}$/;

const MIME_TYPES: Record<string, string> = {
  woff2: "font/woff2",
  woff: "font/woff",
  truetype: "font/ttf",
  opentype: "font/otf",
};

const fontUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FONT_BYTES },
}).single("font");

// Goes by the first bytes of the file, not by what it is called.
const detectFormat = (data: Buffer) => {
  const start = data.subarray(0, 4).toString("latin1");
  if (start === "wOF2") return "woff2";
  if (start === "wOFF") return "woff";
  if (start === "OTTO") return "opentype";
  if (start === "true" || data.readUInt32BE(0) === 0x00010000)
    return "truetype";
  return null;
};

export const listFonts: RequestHandler = async (_req, res) => {
  try {
    const fonts = await Font.find({}, { data: 0 }).sort({ name: 1 }).lean();
    res.json(
      fonts.map((font) => ({
        id: String(font._id),
        name: font.name,
        format: font.format,
        size: font.size,
      }))
    );
  } catch (error) {
    console.error("Error listing fonts:", error);
    res.status(500).json({ message: "Failed to load fonts" });
  }
};

export const getFontFile: RequestHandler = async (req, res) => {
  try {
    const font = await Font.findById(req.params.id);
    if (!font) {
      res.status(404).json({ message: "Font not found" });
      return;
    }

    // The address changes with every upload, so browsers can keep it for good.
    res.set({
      "Content-Type": MIME_TYPES[font.format],
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    res.send(Buffer.from(font.data));
  } catch {
    res.status(404).json({ message: "Font not found" });
  }
};

export const uploadFont: RequestHandler = (req, res) => {
  fontUpload(req, res, async (uploadError) => {
    if (uploadError) {
      const tooBig =
        (uploadError as { code?: string }).code === "LIMIT_FILE_SIZE";
      res.status(400).json({
        message: tooBig
          ? "That font file is too big. The limit is 3 MB."
          : "Could not read that file.",
      });
      return;
    }

    try {
      const name =
        typeof req.body?.name === "string" ? req.body.name.trim() : "";
      if (!NAME_PATTERN.test(name)) {
        res.status(400).json({
          message:
            "Give the font a name using letters, numbers, spaces or hyphens (up to 40 characters).",
        });
        return;
      }

      const file = req.file;
      if (!file || file.buffer.length < 12) {
        res.status(400).json({ message: "Choose a font file to upload." });
        return;
      }

      const format = detectFormat(file.buffer);
      if (!format) {
        res.status(400).json({
          message:
            "That does not look like a font. Use a .woff2, .woff, .ttf or .otf file.",
        });
        return;
      }

      if ((await Font.countDocuments()) >= MAX_FONTS) {
        res.status(400).json({
          message: `You can keep up to ${MAX_FONTS} custom fonts. Delete one first.`,
        });
        return;
      }

      if (await Font.exists({ name: new RegExp(`^${name}$`, "i") })) {
        res
          .status(409)
          .json({ message: "A custom font with that name already exists." });
        return;
      }

      const font = await Font.create({
        name,
        format,
        size: file.buffer.length,
        data: file.buffer,
      });
      res.status(201).json({
        id: String(font._id),
        name: font.name,
        format: font.format,
        size: font.size,
      });
    } catch (error) {
      console.error("Error uploading font:", error);
      res.status(500).json({ message: "Failed to save the font" });
    }
  });
};

export const deleteFont: RequestHandler = async (req, res) => {
  try {
    const deleted = await Font.findByIdAndDelete(req.params.id);
    if (!deleted) {
      res.status(404).json({ message: "Font not found" });
      return;
    }
    res.json({ message: "Font deleted" });
  } catch (error) {
    console.error("Error deleting font:", error);
    res.status(500).json({ message: "Failed to delete the font" });
  }
};
