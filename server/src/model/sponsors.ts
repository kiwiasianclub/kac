import mongoose from "mongoose";

const sponsorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    // Which location tab the sponsor sits under. "newmarket" is only found on
    // sponsors saved before areas existed.
    category: {
      type: String,
      enum: ["cbd", "wider", "other", "newmarket"],
      required: true,
    },
    // The heading within that tab, e.g. "Newmarket" or "North Shore".
    area: { type: String, trim: true, maxlength: 60 },
    // What kind of business it is, for the filter chips.
    kind: {
      type: String,
      enum: ["food", "entertainment", "clothing", "beauty", "misc"],
    },
  },
  { timestamps: true }
);

export const Sponsor = mongoose.model("Sponsor", sponsorSchema);
