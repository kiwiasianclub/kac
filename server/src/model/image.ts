import mongoose from "mongoose";

const { Schema, model } = mongoose;

// Assumed image schema design - can adjust based on client
const imageSchema = new Schema(
  {
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    s3Key: { type: String, required: true, unique: true },
    bucket: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
    tag: { type: String, default: null }, // e.g. "hero", event title
    imageX: { type: Number }, // unset until someone adjusts the photo
    imageY: { type: Number },
    imageZoom: { type: Number },
    galleryKey: { type: Boolean, default: false, index: true },
    galleryYear: { type: Number }, // the year of the event it belongs to
    smallKey: { type: String }, // smaller copies, so pages load quickly
    displayKey: { type: String },
    copiesMade: { type: Boolean },
  },
  { versionKey: false }
);

imageSchema.index({ tag: 1, uploadedAt: -1 });
imageSchema.index({ uploadedAt: -1 });

export const Image = model("Image", imageSchema);
