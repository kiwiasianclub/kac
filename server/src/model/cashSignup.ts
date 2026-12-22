import mongoose from "mongoose";

const { Schema, model } = mongoose;

// A membership sign-up that will be paid for in cash. The member's details
// wait here until an admin scans their QR code and confirms they paid; only
// then is the real account created. The token is what the QR code holds.
const cashSignupSchema = new Schema(
  {
    token: { type: String, required: true, unique: true },
    googleUid: { type: String, required: true, index: true },
    email: { type: String, required: true },
    values: { type: Schema.Types.Mixed, required: true },
    amountCents: { type: Number, required: true },
    status: {
      type: String,
      required: true,
      enum: ["pending", "confirmed"],
      default: "pending",
    },
    confirmedBy: { type: String, default: null },
    confirmedAt: { type: Date, default: null },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false }
);

// Unconfirmed requests clear themselves once they run out.
cashSignupSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { status: "pending" } }
);

export const CashSignup = model("CashSignup", cashSignupSchema);
