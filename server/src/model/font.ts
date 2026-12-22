import mongoose from "mongoose";

const { Schema, model } = mongoose;

// A font file an admin uploaded, kept whole in the database. Font files are
// small (usually well under 500 KB), so this needs no separate file storage.
const fontSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  // The CSS name for the file type: woff2, woff, truetype or opentype.
  format: {
    type: String,
    enum: ["woff2", "woff", "truetype", "opentype"],
    required: true,
  },
  size: { type: Number, required: true },
  data: { type: Buffer, required: true },
  uploadedAt: { type: Date, default: Date.now },
});

export const Font = model("Font", fontSchema);
