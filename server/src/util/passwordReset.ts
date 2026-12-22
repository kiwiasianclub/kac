import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { Credential } from "../model/credential";
import { User } from "../model/user";
import { hashPassword, checkPasswordRules } from "./password";
import { passwordAccountId } from "./passwordAccount";
import { sendMail } from "./mailer";

// How long an emailed reset link works.
export const RESET_LINK_MS = 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const resetLink = (token: string) =>
  `${process.env.CLIENT_URL}/login?mode=reset&token=${token}`;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Emails a reset link if this address has an email-and-password account. It
// does nothing for any other address (and says nothing about it), so the
// caller can answer the same way every time.
export const requestPasswordReset = async (email: string) => {
  const credential = await Credential.findOne({ email });
  if (!credential || credential.pendingUntil) return;

  // The address later joined through Google, so there is no password to reset.
  const member = await User.findOne({ email });
  if (member && member.googleUid !== passwordAccountId(credential._id)) return;

  const token = randomBytes(32).toString("hex");
  await Credential.updateOne(
    { _id: credential._id },
    {
      $set: {
        resetTokenHash: hashToken(token),
        resetExpires: new Date(Date.now() + RESET_LINK_MS),
      },
    }
  );

  const link = resetLink(token);
  await sendMail({
    to: email,
    subject: "Reset your KAC password",
    text: [
      "Hi there!",
      "",
      "We have received a request to reset the password for your Kiwi Asian Club account.",
      "To create a new password, please click the link below.",
      "",
      link,
      "",
      "If you did not request a password reset, please disregard this email. Your password will remain unchanged.",
      "",
      "Kind regards,",
      "Kiwi Asian Club Team",
      "This is an automated message. Please do not reply.",
    ].join("\n"),
    html: `<p>Hi there!</p>
<p>We have received a request to reset the password for your Kiwi Asian Club account.<br>To create a new password, please click the button below.</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 24px;background:#f2b719;color:#0b2d4a;font-weight:bold;text-decoration:none;border-radius:999px">Reset password</a></p>
<p>If you did not request a password reset, please disregard this email. Your password will remain unchanged.</p>
<p>Kind regards,<br>Kiwi Asian Club Team<br><span style="color:#6b7280;font-size:13px">This is an automated message. Please do not reply.</span></p>`,
  });
};

export type ResetResult =
  { ok: true; email: string } | { ok: false; status: number; message: string };

const BAD_LINK = {
  ok: false,
  status: 400,
  message:
    "This reset link has expired or was already used. Ask for a new one.",
} as const;

// Sets a new password from an emailed token, which works once.
export const resetPassword = async (
  token: unknown,
  password: unknown
): Promise<ResetResult> => {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) {
    return BAD_LINK;
  }

  const tokenHash = hashToken(token);
  const credential = await Credential.findOne({
    resetTokenHash: tokenHash,
    resetExpires: { $gt: new Date() },
    pendingUntil: { $exists: false },
  });
  if (!credential) return BAD_LINK;

  const problem = checkPasswordRules(password, credential.email);
  if (problem) return { ok: false, status: 400, message: problem };

  // The token is matched again here, so two uses at once cannot both win.
  const result = await Credential.updateOne(
    { _id: credential._id, resetTokenHash: tokenHash },
    {
      $set: { passwordHash: await hashPassword(password as string) },
      $unset: { resetTokenHash: 1, resetExpires: 1 },
    }
  );
  if (result.modifiedCount !== 1) return BAD_LINK;

  // Sign out every device that was logged in with the old password.
  try {
    await mongoose.connection.collection("sessions").deleteMany({
      "session.passport.user.id": passwordAccountId(credential._id),
    });
  } catch (error) {
    console.error("Could not sign out old sessions after a reset:", error);
  }

  return { ok: true, email: credential.email };
};
