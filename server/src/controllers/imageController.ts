import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { RequestHandler } from "express";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import sharp from "sharp";
import { Image } from "../model/image";
import { User } from "../model/user";
import { s3BucketName, s3Client } from "../config/aws";
import {
  deleteImageFiles,
  makeImageCopies,
  signImageUrls,
} from "../util/imageCopies";
import { ZipWriter } from "../util/zipStream";

const compressImageIfPossible = async (file: Express.Multer.File) => {
  let fileBuffer = file.buffer;
  let mimeType = file.mimetype;
  let originalName = file.originalname;
  let width: number | null = null;
  let height: number | null = null;

  if (mimeType.startsWith("image/")) {
    try {
      const metadata = await sharp(file.buffer).metadata();
      width = metadata.width ?? null;
      height = metadata.height ?? null;
    } catch (err) {
      console.error("Error reading image dimensions with sharp:", err);
    }
  }

  if (mimeType.startsWith("image/") && !mimeType.includes("svg")) {
    try {
      // rotate() keeps phone photos the right way up. PNGs (posters, logos,
      // graphics) are kept lossless; photos get a very high quality setting so
      // little is lost. Smaller copies are made from this later.
      const isPng = mimeType === "image/png";
      const { data, info } = await sharp(file.buffer)
        .rotate()
        .webp(
          isPng
            ? { lossless: true, effort: 4 }
            : { quality: 95, smartSubsample: true, effort: 4 }
        )
        .toBuffer({ resolveWithObject: true });
      fileBuffer = data;
      width = info.width;
      height = info.height;
      mimeType = "image/webp";
      const nameWithoutExt = originalName.includes(".")
        ? originalName.split(".").slice(0, -1).join(".")
        : originalName;
      originalName = `${nameWithoutExt}.webp`;
    } catch (err) {
      console.error("Error compressing image with sharp:", err);
    }
  }
  return { fileBuffer, mimeType, originalName, width, height };
};

const normaliseOptionalString = (value: unknown) => {
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

// If this fails the full-size photo is still used, and it is retried later.
const tryMakingCopies = async (image: any, buffer: Buffer) => {
  try {
    await makeImageCopies(image, buffer);
  } catch (error) {
    console.error("Could not make smaller copies:", error);
  }
};

const getProfileImageTag = (userId: unknown) =>
  `profile-image:${String(userId)}`;

const buildSignedImageResponse = async (image: any) => {
  return {
    id: image._id,
    originalName: image.originalName,
    mimeType: image.mimeType,
    size: image.size,
    width: image.width,
    height: image.height,
    s3Key: image.s3Key,
    uploadedAt: image.uploadedAt,
    tag: image.tag,
    galleryKey: image.galleryKey,
    imageX: image.imageX,
    imageY: image.imageY,
    imageZoom: image.imageZoom,
    ...(await signImageUrls(image)),
  };
};

const replaceImageForTag = async (
  file: Express.Multer.File,
  tag: string | null
) => {
  const existing = tag ? await Image.findOne({ tag }) : null;

  const { fileBuffer, mimeType, originalName, width, height } =
    await compressImageIfPossible(file);

  const fileExtension = originalName.includes(".")
    ? originalName.split(".").pop()
    : "";
  const s3Key = `images/${randomUUID()}${fileExtension ? `.${fileExtension}` : ""}`;

  const image = await Image.create({
    originalName: originalName,
    mimeType: mimeType,
    size: fileBuffer.length,
    width,
    height,
    s3Key,
    bucket: s3BucketName,
    tag,
  });

  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: s3BucketName,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: mimeType,
      })
    );
  } catch (s3Error) {
    console.error("S3 upload failed, rolling back Mongo record:", s3Error);
    await image.deleteOne();
    throw new Error("Failed to upload image to storage");
  }

  await tryMakingCopies(image, fileBuffer);

  if (existing) {
    try {
      await deleteImageFiles(existing);
      await existing.deleteOne();
    } catch (s3Error) {
      console.error("Failed to delete old S3 object:", s3Error);
    }
  }

  return buildSignedImageResponse(image);
};

const getAuthenticatedUser = async (req: Parameters<RequestHandler>[0]) => {
  if (!req.isAuthenticated()) return null;

  const profile = req.user as { id?: string } | undefined;
  if (!profile?.id) return null;

  return User.findOne({ googleUid: profile.id });
};

export const uploadImage: RequestHandler = async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ message: "Image file is required" });
      return;
    }

    const tag = normaliseOptionalString(req.body.tag);

    if (!tag) {
      res.status(400).json({ message: "tag is required" });
      return;
    }

    const galleryKey = req.body.galleryKey === "true";

    const year = Number.parseInt(String(req.body.galleryYear), 10);
    const galleryYear = galleryKey && !Number.isNaN(year) ? year : undefined;

    // galleryKey === false: slot mode — replace existing slot image for this tag.
    if (!galleryKey) {
      const existingSlotImages = await Image.find({
        tag,
        galleryKey: false,
      }).lean();

      for (const existing of existingSlotImages) {
        try {
          await deleteImageFiles(existing);
          await Image.deleteOne({ _id: existing._id });
        } catch (s3Error) {
          // Keep the Mongo record so the orphaned S3 object stays tracked and
          // a future upload can retry deleting it.
          console.error("Failed to delete old S3 object:", s3Error);
        }
      }
    }

    const { fileBuffer, mimeType, originalName, width, height } =
      await compressImageIfPossible(req.file);

    const fileExtension = originalName.includes(".")
      ? originalName.split(".").pop()
      : "";
    const fileSuffix = fileExtension ? `.${fileExtension}` : "";
    const s3Key = `images/${randomUUID()}${fileSuffix}`;

    const newImage = await Image.create({
      originalName: originalName,
      mimeType: mimeType,
      size: fileBuffer.length,
      width,
      height,
      s3Key,
      bucket: s3BucketName,
      tag,
      galleryKey,
      galleryYear,
    });

    try {
      await s3Client.send(
        new PutObjectCommand({
          Bucket: s3BucketName,
          Key: s3Key,
          Body: fileBuffer,
          ContentType: mimeType,
        })
      );
    } catch (s3Error) {
      console.error("S3 upload failed, rolling back Mongo record:", s3Error);
      await newImage.deleteOne();
      res.status(500).json({ message: "Failed to upload image to storage" });
      return;
    }

    await tryMakingCopies(newImage, fileBuffer);

    const response = await buildSignedImageResponse(newImage);
    res.status(201).json(response);
  } catch (error) {
    console.error("Error uploading image:", error);
    res.status(500).json({
      message:
        error instanceof Error ? error.message : "Failed to upload image",
    });
  }
};

export const getImageById: RequestHandler = async (req, res) => {
  try {
    const image = await Image.findById(req.params.id);

    if (!image) {
      res.status(404).json({ message: "Image not found" });
      return;
    }

    const response = await buildSignedImageResponse(image);
    res.json(response);
  } catch (error) {
    console.error("Error fetching image:", error);
    res.status(500).json({ message: "Failed to fetch image" });
  }
};

export const getImageByTag: RequestHandler = async (req, res) => {
  try {
    const image = await Image.findOne({ tag: req.params.tag }).sort({
      uploadedAt: -1,
    });

    if (!image) {
      res.json({ signedUrl: null });
      return;
    }

    res.json(await buildSignedImageResponse(image));
  } catch (error) {
    console.error("Error fetching image by tag:", error);
    res.status(500).json({ message: "Failed to fetch image" });
  }
};

export const getGalleryImagesByTagAndYear: RequestHandler = async (
  req,
  res
) => {
  try {
    const tag = typeof req.query.tag === "string" ? req.query.tag : null;
    const yearStr = typeof req.query.year === "string" ? req.query.year : null;

    if (!tag || !yearStr) {
      res
        .status(400)
        .json({ message: "tag and year query params are required" });
      return;
    }

    const year = Number.parseInt(yearStr, 10);
    if (Number.isNaN(year)) {
      res.status(400).json({ message: "year must be a number" });
      return;
    }

    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year + 1, 0, 1));

    const images = await Image.find({
      tag,
      galleryKey: true,
      // Older photos have no galleryYear, so go by when they were uploaded.
      $or: [
        { galleryYear: year },
        { galleryYear: null, uploadedAt: { $gte: start, $lt: end } },
      ],
    })
      .sort({ uploadedAt: 1 })
      .lean();

    if (!images.length) {
      res.json([]);
      return;
    }

    const mappedImages = await Promise.all(
      images.map(async (image) => {
        return {
          id: image._id,
          originalName: image.originalName,
          width: image.width,
          height: image.height,
          uploadedAt: image.uploadedAt,
          ...(await signImageUrls(image)),
        };
      })
    );

    res.json(mappedImages);
  } catch (error) {
    console.error("Error fetching gallery images:", error);
    res.status(500).json({ message: "Failed to fetch gallery images" });
  }
};

export const getCurrentProfileImage: RequestHandler = async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }

    const image = await Image.findOne({
      tag: getProfileImageTag(user._id),
    }).sort({ uploadedAt: -1 });

    if (!image) {
      res.json({ signedUrl: null });
      return;
    }

    res.json(await buildSignedImageResponse(image));
  } catch (error) {
    console.error("Error fetching profile image:", error);
    res.status(500).json({ message: "Failed to fetch profile image" });
  }
};

export const uploadCurrentProfileImage: RequestHandler = async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }

    if (!req.file) {
      res.status(400).json({ message: "Image file is required" });
      return;
    }

    const image = await replaceImageForTag(
      req.file,
      getProfileImageTag(user._id)
    );

    res.status(201).json(image);
  } catch (error) {
    console.error("Error uploading profile image:", error);
    res.status(500).json({
      message:
        error instanceof Error
          ? error.message
          : "Failed to upload profile image",
    });
  }
};

export const listImages: RequestHandler = async (req, res) => {
  try {
    const images = await Image.find().sort({ uploadedAt: -1 }).lean();
    res.json(images);
  } catch (error) {
    console.error("Error listing images:", error);
    res.status(500).json({ message: "Failed to list images" });
  }
};

// Where a photo sits inside its frame. Returns null if anything isn't a number.
const readPosition = (body: Record<string, unknown> | undefined) => {
  const read = (value: unknown, min: number, max: number) => {
    const parsed = value === "" || value == null ? Number.NaN : Number(value);
    return Number.isFinite(parsed)
      ? Math.min(max, Math.max(min, parsed))
      : null;
  };

  const imageX = read(body?.imageX, 0, 100);
  const imageY = read(body?.imageY, 0, 100);
  const imageZoom = read(body?.imageZoom, 1, 3);

  if (imageX === null || imageY === null || imageZoom === null) return null;
  return { imageX, imageY, imageZoom };
};

const savePositionForTag = async (
  tag: string,
  body: Record<string, unknown> | undefined,
  res: Parameters<RequestHandler>[1]
) => {
  const position = readPosition(body);
  if (!position) {
    res.status(400).json({ message: "imageX, imageY and imageZoom needed" });
    return;
  }

  const image = await Image.findOneAndUpdate(
    { tag, galleryKey: false },
    position,
    { sort: { uploadedAt: -1 }, returnDocument: "after" }
  );

  if (!image) {
    res.status(404).json({ message: "Image not found" });
    return;
  }

  res.json(await buildSignedImageResponse(image));
};

export const updateImagePositionByTag: RequestHandler = async (req, res) => {
  try {
    await savePositionForTag(String(req.params.tag), req.body, res);
  } catch (error) {
    console.error("Error saving image position:", error);
    res.status(500).json({ message: "Failed to save image position" });
  }
};

export const updateCurrentProfileImagePosition: RequestHandler = async (
  req,
  res
) => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }

    await savePositionForTag(getProfileImageTag(user._id), req.body, res);
  } catch (error) {
    console.error("Error saving profile image position:", error);
    res.status(500).json({ message: "Failed to save image position" });
  }
};

export const deleteGalleryImage: RequestHandler = async (req, res) => {
  try {
    const image = await Image.findOne({
      _id: req.params.id,
      galleryKey: true,
    });

    if (!image) {
      res.status(404).json({ message: "Photo not found" });
      return;
    }

    await deleteImageFiles(image);
    await image.deleteOne();
    res.status(204).end();
  } catch (error) {
    console.error("Error deleting gallery image:", error);
    res.status(500).json({ message: "Failed to delete photo" });
  }
};

const MAX_BULK_PHOTOS = 500;

// Reads a list of photo ids from a request, ignoring anything invalid.
const readIds = (value: unknown) => {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const ids = list
    .map((id) => String(id).trim())
    .filter((id) => mongoose.isValidObjectId(id));
  return [...new Set(ids)].slice(0, MAX_BULK_PHOTOS);
};

// The photo as a JPEG, so it opens anywhere.
const photoAsJpeg = async (image: any) => {
  const object = await s3Client.send(
    new GetObjectCommand({ Bucket: image.bucket, Key: image.s3Key })
  );
  const bytes = await object.Body!.transformToByteArray();
  return sharp(bytes)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 92 })
    .toBuffer();
};

const photoFileName = (image: any) =>
  `${image.originalName.replace(/\.[^.]+$/, "") || "photo"}.jpg`;

// Sends the photo as a file to save, converted to JPEG so it opens anywhere.
export const downloadGalleryImage: RequestHandler = async (req, res) => {
  try {
    const image = await Image.findOne({
      _id: req.params.id,
      galleryKey: true,
    });

    if (!image) {
      res.status(404).json({ message: "Photo not found" });
      return;
    }

    const jpeg = await photoAsJpeg(image);
    res.attachment(photoFileName(image));
    res.send(jpeg);
  } catch (error) {
    console.error("Error downloading image:", error);
    res.status(500).json({ message: "Failed to download photo" });
  }
};

// Sends the chosen photos together as one zip file.
export const downloadGalleryZip: RequestHandler = async (req, res) => {
  try {
    const ids = readIds(req.body?.ids);
    if (ids.length === 0) {
      res.status(400).json({ message: "No photos chosen" });
      return;
    }

    const found = await Image.find({ _id: { $in: ids }, galleryKey: true });
    const byId = new Map(found.map((image) => [String(image._id), image]));
    const images = ids.flatMap((id) => byId.get(id) ?? []);
    if (images.length === 0) {
      res.status(404).json({ message: "Photos not found" });
      return;
    }

    const title =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const zipName = `${title.replace(/[^\p{L}\p{N} ._-]/gu, "") || "KAC"} photos.zip`;
    res.attachment(zipName);
    res.type("application/zip");

    const zip = new ZipWriter(res);
    const used = new Set<string>();
    for (const image of images) {
      try {
        let name = photoFileName(image).replace(/[\\/]/g, "-");
        // Two photos can share a file name.
        for (let n = 2; used.has(name.toLowerCase()); n++) {
          name = photoFileName(image).replace(/\.jpg$/, ` (${n}).jpg`);
        }
        used.add(name.toLowerCase());
        await zip.add(name, await photoAsJpeg(image));
      } catch (error) {
        console.error(`Could not add ${image.originalName} to zip:`, error);
      }
    }
    await zip.finish();
  } catch (error) {
    console.error("Error making photo zip:", error);
    if (res.headersSent) {
      res.destroy();
    } else {
      res.status(500).json({ message: "Failed to download photos" });
    }
  }
};

// Deletes the chosen photos.
export const deleteGalleryImages: RequestHandler = async (req, res) => {
  try {
    const ids = readIds(req.body?.ids);
    const images = await Image.find({ _id: { $in: ids }, galleryKey: true });
    let deleted = 0;

    for (const image of images) {
      try {
        await deleteImageFiles(image);
        await image.deleteOne();
        deleted++;
      } catch (error) {
        console.error("Could not delete photo:", error);
      }
    }

    if (deleted < images.length) {
      res.status(500).json({
        message: `Deleted ${deleted} of ${images.length} photos`,
      });
      return;
    }
    res.json({ deleted });
  } catch (error) {
    console.error("Error deleting gallery images:", error);
    res.status(500).json({ message: "Failed to delete photos" });
  }
};
