import { RequestHandler } from "express";
import mongoose from "mongoose";
import { FreeMember } from "../model/freeMember";
import { User } from "../model/user";
import { getMembershipYear } from "../util/date";
import { normaliseEmail } from "../util/freeMembership";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PER_REQUEST = 200;

export const listFreeMembers: RequestHandler = async (_req, res) => {
  try {
    const entries = await FreeMember.find().sort({ createdAt: -1 }).lean();
    const members = await User.find({
      email: { $in: entries.map((entry) => entry.email) },
    })
      .select("email firstName lastName latestMembershipYear")
      .lean();
    const byEmail = new Map(
      members.map((member) => [String(member.email).toLowerCase(), member])
    );

    const year = getMembershipYear();
    res.status(200).json(
      entries.map((entry) => {
        const member = byEmail.get(entry.email);
        return {
          id: entry._id,
          email: entry.email,
          note: entry.note ?? "",
          createdAt: entry.createdAt,
          status: !member
            ? "not-joined"
            : member.latestMembershipYear === year
              ? "member"
              : "expired",
          memberName: member ? `${member.firstName} ${member.lastName}` : null,
        };
      })
    );
  } catch (err) {
    console.error("Error listing free members:", err);
    res.status(500).json({ message: "Could not load the list." });
  }
};

// Body: { emails: string | string[], note?: string }
// A string can hold several addresses separated by spaces, commas or lines.
export const addFreeMembers: RequestHandler = async (req, res) => {
  const raw = req.body?.emails;
  const list: unknown[] = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
      ? raw.split(/[\s,;]+/)
      : [];
  const note =
    typeof req.body?.note === "string"
      ? req.body.note.trim().slice(0, 100)
      : "";

  const emails: string[] = [];
  const invalid: string[] = [];
  for (const item of list) {
    const email = normaliseEmail(item);
    if (!email) continue;
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) invalid.push(email);
    else if (!emails.includes(email)) emails.push(email);
  }

  if (emails.length === 0) {
    res.status(400).json({
      message: invalid.length
        ? `Not a valid email address: ${invalid.join(", ")}`
        : "Enter at least one email address.",
    });
    return;
  }
  if (emails.length > MAX_PER_REQUEST) {
    res
      .status(400)
      .json({ message: `Add at most ${MAX_PER_REQUEST} at a time.` });
    return;
  }

  try {
    const result = await FreeMember.bulkWrite(
      emails.map((email) => ({
        updateOne: {
          filter: { email },
          update: { $setOnInsert: { email, note } },
          upsert: true,
        },
      }))
    );
    const added = result.upsertedCount;
    res.status(200).json({
      added,
      alreadyListed: emails.length - added,
      invalid,
    });
  } catch (err) {
    console.error("Error adding free members:", err);
    res.status(500).json({ message: "Could not save the list." });
  }
};

export const removeFreeMember: RequestHandler = async (req, res) => {
  const id = String(req.params.id);
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid id." });
    return;
  }

  try {
    const removed = await FreeMember.findByIdAndDelete(id);
    if (!removed) {
      res.status(404).json({ message: "Not on the list." });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Error removing free member:", err);
    res.status(500).json({ message: "Could not remove them." });
  }
};
