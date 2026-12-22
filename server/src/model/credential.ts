import mongoose from "mongoose";

const { Schema, model } = mongoose;

// A sign-in with an email address and password. This is only the way someone
// proves who they are; their member details still live in the User collection.
// A new sign-up stays "pending" (pendingUntil is set) until the person has
// filled in the join form and paid. Pending sign-ups cannot log in and are
// deleted by MongoDB once pendingUntil passes, so quitting half way leaves no
// account behind. Joining removes pendingUntil, and accounts made before this
// existed never had it, so they stay as they are.
// The member record is tied to this one by its googleUid, which for these
// accounts is "pw:" followed by this document's id (see util/passwordAccount).
const credentialSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    pendingUntil: { type: Date, index: { expireAfterSeconds: 0 } },
    // A password reset link: only a hash of the token is kept, so a copy of
    // the database cannot be used to take over an account.
    resetTokenHash: { type: String, index: true, sparse: true },
    resetExpires: { type: Date },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Credential = model("Credential", credentialSchema);
