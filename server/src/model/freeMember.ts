import mongoose from "mongoose";

const { Schema, model } = mongoose;

// An email address that joins and renews for free, such as an exec or a past
// exec. Admins manage the list; see util/freeMembership for who can use it.
const freeMemberSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    note: { type: String, default: "", maxlength: 100 },
  },
  { timestamps: true, versionKey: false }
);

export const FreeMember = model("FreeMember", freeMemberSchema);
