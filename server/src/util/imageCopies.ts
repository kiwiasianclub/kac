import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import mongoose from "mongoose";
import sharp from "sharp";
import { Image } from "../model/image";
import { s3Client } from "../config/aws";

// Longest side in pixels. "small" is for tiles and cards, "display" for large
// pictures and full screen. The original is kept for downloads.
const COPIES = [
  { field: "smallKey", size: 1200, quality: 85 },
  { field: "displayKey", size: 2400, quality: 90 },
] as const;

export const makeImageCopies = async (image: any, buffer: Buffer) => {
  const { width = 0, height = 0 } = await sharp(buffer).metadata();
  const update: Record<string, unknown> = { copiesMade: true };

  for (const { field, size, quality } of COPIES) {
    if (Math.max(width, height) <= size) continue;

    const body = await sharp(buffer)
      .rotate()
      .resize({ width: size, height: size, fit: "inside" })
      .webp({ quality })
      .toBuffer();
    const key = `${image.s3Key.replace(/\.[^./]+$/, "")}-${size}.webp`;

    await s3Client.send(
      new PutObjectCommand({
        Bucket: image.bucket,
        Key: key,
        Body: body,
        ContentType: "image/webp",
      })
    );
    update[field] = key;
  }

  await Image.updateOne({ _id: image._id }, update);
  Object.assign(image, update);
};

// Removes the original and its smaller copies.
export const deleteImageFiles = async (image: any) => {
  for (const key of [image.smallKey, image.displayKey, image.s3Key]) {
    if (!key) continue;
    await s3Client.send(
      new DeleteObjectCommand({ Bucket: image.bucket, Key: key })
    );
  }
};

const DAY = 24 * 60 * 60;
const LINK_CHANGES_EVERY = 3 * DAY;
const LINK_LASTS = 7 * DAY; // the longest S3 allows
const PRIVATE_LINK_LASTS = 15 * 60;

// Site photos get the same link for a few days, so browsers can keep them
// instead of downloading them again. Profile pictures stay short-lived.
export const signImageUrl = (image: any, key: string) => {
  if (image.tag?.startsWith("profile-image:")) {
    return getSignedUrl(
      s3Client,
      new GetObjectCommand({ Bucket: image.bucket, Key: key }),
      { expiresIn: PRIVATE_LINK_LASTS }
    );
  }

  const period = LINK_CHANGES_EVERY * 1000;
  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: image.bucket,
      Key: key,
      ResponseCacheControl: `private, max-age=${LINK_LASTS}, immutable`,
    }),
    {
      expiresIn: LINK_LASTS,
      signingDate: new Date(Math.floor(Date.now() / period) * period),
    }
  );
};

export const signImageUrls = async (image: any) => {
  const signedUrl = await signImageUrl(image, image.displayKey || image.s3Key);
  const smallUrl = image.smallKey
    ? await signImageUrl(image, image.smallKey)
    : signedUrl;
  return { signedUrl, smallUrl };
};

// Makes copies for photos uploaded before this existed, one at a time.
const addMissingCopies = async () => {
  const images = await Image.find({ copiesMade: { $ne: true } }).lean();

  for (const image of images) {
    try {
      const object = await s3Client.send(
        new GetObjectCommand({ Bucket: image.bucket, Key: image.s3Key })
      );
      const bytes = await object.Body!.transformToByteArray();
      await makeImageCopies(image, Buffer.from(bytes));
      console.log(`Made smaller copies of ${image.originalName}`);
    } catch (error) {
      console.error(`Could not copy ${image.originalName}:`, error);
    }
  }
};

export const addMissingCopiesOnceConnected = () => {
  mongoose.connection.once("connected", () => {
    addMissingCopies().catch((error) =>
      console.error("Could not make smaller copies:", error)
    );
  });
};
