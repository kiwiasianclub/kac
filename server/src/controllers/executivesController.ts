import { RequestHandler } from "express";
import mongoose from "mongoose";
import { Executive } from "../model/executive";
import { deleteImagesByTag } from "../util/imageCleanup";

const normaliseRoleGroup = (value?: string) =>
  (value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 40) || "other";

export const addExec: RequestHandler = async (req, res, next) => {
  try {
    req.body.roleGroup = normaliseRoleGroup(req.body.roleGroup);
    const newExec = new Executive(req.body);
    newExec.imageURL = `exec-image:${newExec._id}`;
    const savedExec = await newExec.save();
    res.status(201).json(savedExec);
  } catch (err) {
    console.error("[!] Error adding executive: ", err);
    res.status(500).json({
      message: "Error adding executive.",
      error: err,
    });
  }
};

export const editExec: RequestHandler = async (req, res, next) => {
  try {
    if ("roleGroup" in req.body) {
      req.body.roleGroup = normaliseRoleGroup(req.body.roleGroup);
    }

    const updatedExec = await Executive.findByIdAndUpdate(
      req.params.id,
      req.body,
      { returnDocument: "after" }
    ).lean();

    if (!updatedExec) {
      return res.status(404).json({ message: "Executive not found." });
    }

    res.status(200).json(updatedExec);
  } catch (err) {
    console.error("[!] Error editing executive: ", err);
    res.status(500).json({
      message: "Error editing executive.",
      error: err,
    });
  }
};

export const deleteExec: RequestHandler = async (req, res, next) => {
  try {
    const executive = await Executive.findById(req.params.id);
    if (!executive) {
      return res.status(404).json({ message: "Executive not found." });
    }

    const failedImageDeletes = executive.imageURL?.startsWith("exec-image:")
      ? await deleteImagesByTag(executive.imageURL)
      : 0;
    await executive.deleteOne();

    res.status(200).json({
      message: "Executive deleted successfully.",
      imageCleanupWarning:
        failedImageDeletes > 0
          ? `${failedImageDeletes} image(s) could not be deleted from storage.`
          : undefined,
    });
  } catch (err) {
    console.error("[!] Error deleting executive and image: ", err);
    res.status(500).json({
      message: "Error deleting executive and image.",
      error: err,
    });
  }
};

export const getAllExecs: RequestHandler = async (req, res, next) => {
  try {
    const executives = await Executive.find().sort({ createdAt: 1 }).lean();
    const rank = (exec: { order?: number | null }) =>
      typeof exec.order === "number" ? exec.order : Number.MAX_SAFE_INTEGER;
    // Stable sort, so executives without an order stay oldest first.
    executives.sort((a, b) => rank(a) - rank(b));
    const mappedExecs = executives.map((exec) => ({
      ...exec,
      id: exec._id,
    }));
    res.status(200).json(mappedExecs);
  } catch (err) {
    console.error("[!] Error fetching executives: ", err);
    res.status(500).json({
      message: "Error fetching executives.",
      error: err,
    });
  }
};

// Body: { ids: string[] } - every executive, in the order they should appear.
export const reorderExecs: RequestHandler = async (req, res) => {
  const ids = req.body?.ids;
  if (
    !Array.isArray(ids) ||
    ids.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id)) ||
    new Set(ids).size !== ids.length
  ) {
    res.status(400).json({ message: "Send each executive id once." });
    return;
  }

  try {
    const existing = await Executive.find().select("_id").lean();
    const sent = new Set<string>(ids);
    if (
      existing.length !== ids.length ||
      !existing.every((exec) => sent.has(String(exec._id)))
    ) {
      res.status(409).json({
        message:
          "The executive list has changed. Refresh the page and try again.",
      });
      return;
    }

    await Executive.bulkWrite(
      ids.map((id: string, index: number) => ({
        updateOne: { filter: { _id: id }, update: { $set: { order: index } } },
      })),
      { timestamps: false }
    );
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[!] Error reordering executives: ", err);
    res.status(500).json({ message: "Error saving the new order." });
  }
};
