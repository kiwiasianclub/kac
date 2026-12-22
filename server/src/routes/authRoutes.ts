import express from "express";
import passport from "passport";
import { Credential } from "../model/credential";
import { User } from "../model/user";
import { getMembershipYear } from "../util/date";
import {
  checkPasswordRules,
  hashPassword,
  spendTimeLikeAHash,
  verifyPassword,
} from "../util/password";
import {
  isPasswordAccountId,
  passwordAccountId,
  passwordProfile,
} from "../util/passwordAccount";
import { RateLimiter } from "../util/rateLimit";
import { requestPasswordReset, resetPassword } from "../util/passwordReset";
import { isFreeMembershipEligible } from "../util/freeMembership";
import {
  PENDING_SIGNUP_MS,
  passwordAccountExists,
} from "../util/pendingCredential";

const router = express.Router();

type Role = "guest" | "legacy" | "member" | "admin";

const deriveRole = (existingUser: any): Role => {
  if (!existingUser) return "legacy";
  if (existingUser.isAdmin) return "admin";
  if (existingUser.latestMembershipYear === getMembershipYear())
    return "member";
  return "legacy";
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX_LENGTH = 254;

const WAIT_MESSAGE = (seconds: number) =>
  `Too many attempts. Try again in ${Math.ceil(seconds / 60)} minute${
    seconds > 60 ? "s" : ""
  }.`;

// Attempts per address, and failed log-ins per email (cleared on success).
const registerByIp = new RateLimiter(60 * 60 * 1000, 10);
const loginByIp = new RateLimiter(15 * 60 * 1000, 40);
const loginFailuresByEmail = new RateLimiter(15 * 60 * 1000, 8);
// Reset emails: a few per address, so nobody can fill someone's inbox, and
// reset attempts per address in case someone guesses at links.
const forgotByIp = new RateLimiter(60 * 60 * 1000, 10);
const forgotByEmail = new RateLimiter(60 * 60 * 1000, 3);
const resetByIp = new RateLimiter(15 * 60 * 1000, 20);

const GOOGLE_ONLY =
  "This email already has a KAC account that signs in with Google. Use Sign in with Google instead.";

const cleanEmail = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > EMAIL_MAX_LENGTH) return null;
  return EMAIL_PATTERN.test(email) ? email : null;
};

// Signs the person in by putting the same kind of profile in the session that
// a Google sign-in would.
const startSession = (
  req: express.Request,
  res: express.Response,
  credentialId: unknown,
  email: string,
  status: number
) => {
  const profile = passwordProfile(credentialId, email);

  req.login(profile as Express.User, async (loginError) => {
    if (loginError) {
      console.error("Error starting password session:", loginError);
      res.status(500).json({ message: "Could not sign you in. Try again." });
      return;
    }

    try {
      const member = await User.exists({ googleUid: profile.id });
      res.status(status).json({ ok: true, hasAccount: !!member });
    } catch (error) {
      console.error("Error checking member after sign-in:", error);
      res.status(500).json({ message: "Could not sign you in. Try again." });
    }
  });
};

// Create an email-and-password account. Joining the club (details and payment)
// is the same sign-up page that Google sign-ins use afterwards.
router.post("/register", async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;

  const wait = registerByIp.waitSeconds(req.ip ?? "unknown");
  if (wait > 0) {
    res.status(429).json({ message: WAIT_MESSAGE(wait) });
    return;
  }
  registerByIp.record(req.ip ?? "unknown");

  if (!email) {
    res.status(400).json({ message: "Enter a valid email address." });
    return;
  }

  const problem = checkPasswordRules(password, email);
  if (problem) {
    res.status(400).json({ message: problem });
    return;
  }

  try {
    const member = await User.findOne({ email });
    if (member) {
      res.status(409).json({
        message: isPasswordAccountId(member.googleUid)
          ? "An account with this email already exists. Log in instead."
          : GOOGLE_ONLY,
      });
      return;
    }

    const existing = await Credential.findOne({ email });
    if (existing && !existing.pendingUntil) {
      res.status(409).json({
        message: "An account with this email already exists. Log in instead.",
      });
      return;
    }
    // An unfinished earlier sign-up is not an account yet, so start over.
    if (existing) await Credential.deleteOne({ _id: existing._id });

    const credential = await Credential.create({
      email,
      passwordHash: await hashPassword(password as string),
      pendingUntil: new Date(Date.now() + PENDING_SIGNUP_MS),
    });

    startSession(req, res, credential._id, email, 201);
  } catch (error: any) {
    if (error?.code === 11000) {
      res.status(409).json({
        message: "An account with this email already exists. Log in instead.",
      });
      return;
    }
    console.error("Error creating password account:", error);
    res.status(500).json({ message: "Could not create your account." });
  }
});

// Log in with an email and password.
router.post("/login", async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const password = req.body?.password;
  const ip = req.ip ?? "unknown";

  const ipWait = loginByIp.waitSeconds(ip);
  if (ipWait > 0) {
    res.status(429).json({ message: WAIT_MESSAGE(ipWait) });
    return;
  }
  loginByIp.record(ip);

  const invalid = () =>
    res.status(401).json({ message: "Incorrect email or password." });

  if (!email || typeof password !== "string" || password.length === 0) {
    invalid();
    return;
  }

  const emailWait = loginFailuresByEmail.waitSeconds(email);
  if (emailWait > 0) {
    res.status(429).json({ message: WAIT_MESSAGE(emailWait) });
    return;
  }

  try {
    const credential = await Credential.findOne({ email });

    if (!credential) {
      await spendTimeLikeAHash(password);
      loginFailuresByEmail.record(email);
      invalid();
      return;
    }

    if (!(await verifyPassword(password, credential.passwordHash))) {
      loginFailuresByEmail.record(email);
      invalid();
      return;
    }

    loginFailuresByEmail.reset(email);

    if (credential.pendingUntil) {
      res.status(409).json({
        message:
          "That sign-up was never finished, so no account was made. Choose Create account to start again.",
      });
      return;
    }

    // The email later joined through Google, so that is now its member record.
    const member = await User.findOne({ email });
    if (member && member.googleUid !== passwordAccountId(credential._id)) {
      res.status(409).json({ message: GOOGLE_ONLY });
      return;
    }

    startSession(req, res, credential._id, email, 200);
  } catch (error) {
    console.error("Error logging in with a password:", error);
    res.status(500).json({ message: "Could not log you in. Try again." });
  }
});

// Emails a link to choose a new password. The answer is the same whether or not
// the address has an account, so this cannot be used to find who has one.
router.post("/forgot", async (req, res) => {
  const email = cleanEmail(req.body?.email);
  const ip = req.ip ?? "unknown";

  const wait = forgotByIp.waitSeconds(ip);
  if (wait > 0) {
    res.status(429).json({ message: WAIT_MESSAGE(wait) });
    return;
  }
  forgotByIp.record(ip);

  if (!email) {
    res.status(400).json({ message: "Enter a valid email address." });
    return;
  }

  try {
    // Over the limit for this address: say nothing, send nothing.
    if (forgotByEmail.waitSeconds(email) === 0) {
      forgotByEmail.record(email);
      await requestPasswordReset(email);
    }
  } catch (error) {
    console.error("Could not send a password reset email:", error);
  }

  res.status(200).json({ ok: true });
});

// Sets a new password using the link from the email.
router.post("/reset", async (req, res) => {
  const ip = req.ip ?? "unknown";
  const wait = resetByIp.waitSeconds(ip);
  if (wait > 0) {
    res.status(429).json({ message: WAIT_MESSAGE(wait) });
    return;
  }
  resetByIp.record(ip);

  try {
    const result = await resetPassword(req.body?.token, req.body?.password);
    if (!result.ok) {
      res.status(result.status).json({ message: result.message });
      return;
    }
    loginFailuresByEmail.reset(result.email);
    res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Error resetting a password:", error);
    res
      .status(500)
      .json({ message: "Could not reset your password. Try again." });
  }
});

// Google login route
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

// Google redirects back here after login
router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/" }),
  (req, res) => {
    const profile = req.user as any;
    if (profile?.hasAccount) {
      res.redirect(`${process.env.CLIENT_URL!}/`);
    } else {
      res.redirect(`${process.env.CLIENT_URL!}/signup`);
    }
  }
);

// Logout route
router.get("/logout", (req, res) => {
  req.logout(() => {
    res.redirect(process.env.CLIENT_URL!);
  });
});

// Route to check if user is authenticated.
// Does a live DB lookup so hasAccount and role are always accurate -
// prevents the back-button bug where a mid-signup user appears logged in.
router.get("/me", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.json({ role: "guest" });
    return;
  }

  const profile = req.user as any;
  const existingUser = await User.findOne({ googleUid: profile.id });

  // A sign-up that was never finished is deleted after a day. Its session
  // must not outlive it.
  if (
    !existingUser &&
    isPasswordAccountId(profile.id) &&
    !(await passwordAccountExists(profile.id))
  ) {
    req.logout(() => res.json({ role: "guest" }));
    return;
  }

  profile.freeMembership = await isFreeMembershipEligible(profile);
  profile.hasAccount = !!existingUser;
  profile.role = deriveRole(existingUser);
  // University of Auckland members who skipped their student ID or UPI at
  // sign-up are asked to add it.
  profile.missingDetails =
    existingUser && existingUser.university === "The University of Auckland"
      ? { studentId: !existingUser.studentId, upi: !existingUser.upi }
      : { studentId: false, upi: false };

  // Password accounts have no name of their own until they join the club.
  if (existingUser && isPasswordAccountId(profile.id)) {
    profile.displayName = `${existingUser.firstName} ${existingUser.lastName}`;
  }

  res.json(profile);
});

export default router;
