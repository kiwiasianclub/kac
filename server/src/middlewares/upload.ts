import type { RequestHandler } from "express";
import multer from "multer";

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

// Limited to 5MB and only allows JPEG, PNG, WEBP, and GIF - Need to update depending on the client's info
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      cb(new Error("Only JPEG, PNG, WEBP, and GIF files are allowed"));
      return;
    }

    cb(null, true);
  },
});

// Event photo uploads: the photo itself plus, when the browser already made
// them, its two smaller copies. Everything else still sends just "image".
const photoWithCopies = upload.fields([
  { name: "image", maxCount: 1 },
  { name: "display", maxCount: 1 },
  { name: "small", maxCount: 1 },
]);

export const uploadWithCopies: RequestHandler[] = [
  photoWithCopies,
  (req, res, next) => {
    const files = req.files as
      Record<string, Express.Multer.File[] | undefined> | undefined;
    req.file = files?.image?.[0];
    res.locals.photoCopies = {
      display: files?.display?.[0],
      small: files?.small?.[0],
    };
    next();
  },
];
