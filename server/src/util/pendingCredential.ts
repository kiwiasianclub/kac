import mongoose from "mongoose";
import { Credential } from "../model/credential";
import { PASSWORD_ID_PREFIX, isPasswordAccountId } from "./passwordAccount";

// How long a new sign-up is kept while the person fills in the join form.
export const PENDING_SIGNUP_MS = 24 * 60 * 60 * 1000;
// Once they start paying, keep it longer so a paid-for sign-up can never
// lose its account half way through.
export const PENDING_PAYMENT_MS = 7 * 24 * 60 * 60 * 1000;

const credentialIdOf = (accountId: string) => {
  const id = accountId.slice(PASSWORD_ID_PREFIX.length);
  return mongoose.isValidObjectId(id) ? id : null;
};

// Whether the credential behind a "pw:" session still exists.
export const passwordAccountExists = async (accountId: string) => {
  const id = credentialIdOf(accountId);
  return id ? !!(await Credential.exists({ _id: id })) : false;
};

// The sign-up is complete: this credential is now a real account.
export const confirmPasswordAccount = async (accountId: unknown) => {
  if (!isPasswordAccountId(accountId)) return;
  const id = credentialIdOf(accountId);
  if (!id) return;
  try {
    await Credential.updateOne({ _id: id }, { $unset: { pendingUntil: 1 } });
  } catch (error) {
    // The member already exists, so do not fail the request over this. The
    // account stays pending, so log it for an admin to clear in Atlas.
    console.error(`Could not confirm password account ${accountId}:`, error);
  }
};

// A membership payment has started: give a still-pending sign-up more time.
export const extendPendingSignup = async (accountId: unknown) => {
  if (!isPasswordAccountId(accountId)) return;
  const id = credentialIdOf(accountId);
  if (!id) return;
  try {
    await Credential.updateOne(
      { _id: id, pendingUntil: { $exists: true } },
      { $set: { pendingUntil: new Date(Date.now() + PENDING_PAYMENT_MS) } }
    );
  } catch (error) {
    console.error(`Could not extend pending sign-up ${accountId}:`, error);
  }
};
