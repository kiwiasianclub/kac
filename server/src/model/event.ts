import mongoose from "mongoose";
import { getEventTicketAmount } from "../util/eventPayment";

const { Schema, model } = mongoose;

const eventSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    imageUrl: { type: String, required: true },
    datetime: { type: Date, required: true },
    location: { type: String, trim: true, maxlength: 200, default: "" },
    price: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: (price: number) => {
          try {
            getEventTicketAmount(price);
            return true;
          } catch {
            return false;
          }
        },
        message: "Price must be a valid NZD amount with at most two decimals.",
      },
    },
    capacity: {
      type: Number,
      required: false,
      min: [1, "Capacity must be at least 1."],
      validate: {
        validator: (capacity: number | null) =>
          capacity == null || Number.isInteger(capacity),
        message: "Capacity must be a whole number.",
      },
    },
    registrationVersion: { type: Number, default: 0 },
    registrationRequired: { type: Boolean, default: true }, // false for events with no website sign-up
    // Where the Sign up button goes when sign-up isn't handled on this website.
    signUpUrl: { type: String, required: false, trim: true, maxlength: 2000 },
    groupBuddyEnabled: { type: Boolean, default: true },
    dietaryRequirementsEnabled: { type: Boolean, default: true },
    customQuestions: {
      type: [
        new Schema(
          {
            id: { type: String, required: true, maxlength: 100 },
            label: { type: String, required: true, trim: true, maxlength: 300 },
            enabled: { type: Boolean, default: true },
            required: { type: Boolean, default: false },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    // When sign-ups open. If unset, sign-ups open as soon as the event is shown.
    releaseDatetime: { type: Date, required: false },
    // When the event info and poster appear on the website. null = straight
    // away. Events saved before this field existed (field absent) keep using
    // releaseDatetime, so nothing already hidden suddenly shows up.
    infoReleaseDatetime: { type: Date, required: false },
    // Whether the event photos can be seen by everyone. Events saved before
    // this existed (field absent) count as public so their photos stay up.
    photosPublished: { type: Boolean, required: false },
    // If set (and photosPublished is false), the photos go public at this time.
    photosPublishAt: { type: Date, required: false },
    // How the photo gallery is ordered (pinned photos always come first).
    gallerySort: {
      type: String,
      enum: ["uploaded", "taken-asc", "taken-desc", "name-asc", "name-desc"],
      default: "uploaded",
    },
  },
  { versionKey: false }
);

export const Event = model("Event", eventSchema);
