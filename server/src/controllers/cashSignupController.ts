import { randomBytes } from "crypto";
import { Request, Response } from "express";
import { User } from "../model/user";
import { Payment } from "../model/payment";
import { CashSignup } from "../model/cashSignup";
import { getMembershipAmountCents } from "../util/membershipPrice";
import {
  confirmPasswordAccount,
  extendPendingSignup,
} from "../util/pendingCredential";
import {
  duplicateMessage,
  memberFields,
  validateSignup,
  type SignupValues,
} from "./userController";

// How long a cash request stays valid for an admin to confirm.
const CASH_SIGNUP_MS = 3 * 24 * 60 * 60 * 1000;

const asValues = (stored: unknown) => stored as SignupValues;

// The member picked "paying via cash": keep their details until an admin
// confirms the cash. Calling this again updates the same request, so the QR
// code they are already showing keeps working.
export const createCashSignup = async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ message: "Not authenticated" });
    return;
  }

  const profile = req.user as any;
  const googleUid: string = profile.id;
  const email: string | undefined = profile.emails?.[0]?.value;

  if (!email) {
    res
      .status(400)
      .json({ message: "Could not retrieve email from your account" });
    return;
  }

  const validation = validateSignup(req.body);
  if (validation.errors.length > 0) {
    res.status(400).json({ message: validation.errors.join(" ") });
    return;
  }

  try {
    const unique: Record<string, string | undefined> = {
      googleUid,
      email,
      studentId: validation.values.studentId || undefined,
      upi: validation.values.upi || undefined,
    };

    for (const [field, value] of Object.entries(unique)) {
      if (value && (await User.exists({ [field]: value }))) {
        res.status(409).json({
          message:
            field === "googleUid"
              ? "Account already exists for this Google user"
              : duplicateMessage(field),
        });
        return;
      }
    }

    const amountCents = await getMembershipAmountCents();
    const request = await CashSignup.findOneAndUpdate(
      { googleUid, status: "pending" },
      {
        $set: {
          email,
          values: validation.values,
          amountCents,
          expiresAt: new Date(Date.now() + CASH_SIGNUP_MS),
        },
        $setOnInsert: { token: randomBytes(24).toString("base64url") },
      },
      { upsert: true, new: true }
    );

    // A password sign-up must not be cleared away while it waits for cash.
    await extendPendingSignup(googleUid);

    res.status(200).json({ token: request.token, amountCents });
  } catch (err) {
    console.error("Error creating cash sign-up:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// The member's own page asks this while it shows the QR code, so it can move
// on as soon as an admin confirms.
export const getMyCashSignupStatus = async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ message: "Not authenticated" });
    return;
  }

  const googleUid = (req.user as any).id as string;

  try {
    if (await User.exists({ googleUid })) {
      res.status(200).json({ status: "confirmed" });
      return;
    }

    const pending = await CashSignup.exists({
      googleUid,
      status: "pending",
      expiresAt: { $gt: new Date() },
    });
    res.status(200).json({ status: pending ? "pending" : "none" });
  } catch (err) {
    console.error("Error reading cash sign-up status:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// What an admin sees after scanning the QR code.
export const previewCashSignup = async (req: Request, res: Response) => {
  try {
    const request = await CashSignup.findOne({ token: req.params.token });

    if (
      !request ||
      (request.status === "pending" && request.expiresAt < new Date())
    ) {
      res.status(404).json({
        message: "This cash sign-up was not found or has expired.",
      });
      return;
    }

    const values = asValues(request.values);
    res.status(200).json({
      status: request.status,
      name: `${values.firstName ?? ""} ${values.lastName ?? ""}`.trim(),
      email: request.email,
      university: values.university,
      faculties: values.faculties ?? [],
      amountCents: request.amountCents,
      requestedAt: request.createdAt,
      confirmedAt: request.confirmedAt,
    });
  } catch (err) {
    console.error("Error reading cash sign-up:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};

// An admin has received the cash: create the membership.
export const confirmCashSignup = async (req: Request, res: Response) => {
  const adminUid = (req.user as any).id as string;
  const { token } = req.params;

  try {
    // Claim it first, so scanning twice can never create two members.
    const request = await CashSignup.findOneAndUpdate(
      { token, status: "pending", expiresAt: { $gt: new Date() } },
      {
        $set: {
          status: "confirmed",
          confirmedBy: adminUid,
          confirmedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!request) {
      const existing = await CashSignup.findOne({ token });
      if (existing?.status === "confirmed") {
        res.status(409).json({ message: "This sign-up is already confirmed." });
      } else {
        res.status(404).json({
          message: "This cash sign-up was not found or has expired.",
        });
      }
      return;
    }

    const release = () =>
      CashSignup.updateOne(
        { _id: request._id },
        { $set: { status: "pending", confirmedBy: null, confirmedAt: null } }
      );

    let newUser;
    try {
      newUser = await User.create(
        memberFields(request.googleUid, request.email, asValues(request.values))
      );
    } catch (err: any) {
      await release();
      if (err.code === 11000) {
        const duplicateField = Object.keys(err.keyPattern || {})[0];
        res.status(409).json({ message: duplicateMessage(duplicateField) });
        return;
      }
      throw err;
    }

    await confirmPasswordAccount(request.googleUid);

    try {
      await CashSignup.updateOne(
        { _id: request._id },
        { $set: { userId: newUser._id } }
      );
      await Payment.create({
        stripePaymentIntentId: `cash_${request._id}`,
        googleUid: request.googleUid,
        userId: newUser._id,
        type: "membership",
        amount: request.amountCents,
        currency: "nzd",
        status: "succeeded",
        paidAt: new Date(),
      });
    } catch (recordErr) {
      // The member exists; only the paper trail failed.
      console.error(
        `Cash sign-up ${request._id} confirmed but its records were not saved:`,
        recordErr
      );
    }

    res.status(200).json({ status: "confirmed" });
  } catch (err) {
    console.error("Error confirming cash sign-up:", err);
    res.status(500).json({ message: "Internal server error" });
  }
};
