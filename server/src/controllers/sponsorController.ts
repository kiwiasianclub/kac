import mongoose from "mongoose";
import { RequestHandler } from "express";
import { Sponsor } from "../model/sponsors";
import { deleteImagesByTag, renameImagesByTag } from "../util/imageCleanup";
import { importSponsorBatch } from "../util/oldSiteSponsors";

const categories = ["cbd", "wider", "other", "newmarket"] as const;
const kinds = ["food", "entertainment", "clothing", "beauty", "misc"] as const;
const choices = { category: categories, kind: kinds };
const requiredFields = ["name", "description", "category"] as const;
const optionalFields = ["area", "kind"] as const;
const MAX_AREA_LENGTH = 60;

type SponsorInput = {
  name: string;
  description: string;
  category: (typeof categories)[number];
  area: string;
  kind: (typeof kinds)[number];
};

const sponsorImageTag = (name: string) =>
  `sponsor-${name.toLowerCase().replace(/\s+/g, "-")}`;

const validateSponsorInput = (
  body: unknown,
  partial = false
): { data: Partial<SponsorInput>; errors: string[] } => {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { data: {}, errors: ["Sponsor data must be an object."] };
  }

  const input = body as Record<string, unknown>;
  const data: Partial<SponsorInput> = {};
  const errors: string[] = [];

  for (const field of [...requiredFields, ...optionalFields]) {
    if (!(field in input)) {
      const required = (requiredFields as readonly string[]).includes(field);
      if (!partial && required) errors.push(`${field} is required.`);
      continue;
    }

    const value = input[field];
    if (typeof value !== "string" || value.trim().length === 0) {
      errors.push(`${field} must not be blank.`);
      continue;
    }

    const trimmedValue = value.trim();
    if (
      (field === "category" || field === "kind") &&
      !(choices[field] as readonly string[]).includes(trimmedValue)
    ) {
      errors.push(`${field} must be one of: ${choices[field].join(", ")}.`);
      continue;
    }
    if (field === "area" && trimmedValue.length > MAX_AREA_LENGTH) {
      errors.push(`area must be ${MAX_AREA_LENGTH} characters or fewer.`);
      continue;
    }
    Object.assign(data, { [field]: trimmedValue });
  }

  if (partial && Object.keys(data).length === 0 && errors.length === 0) {
    errors.push("At least one sponsor field must be provided.");
  }

  return { data, errors };
};

const sendSponsorError = (
  res: Parameters<RequestHandler>[1],
  operation: string,
  error: unknown
) => {
  console.error(`Error ${operation} sponsor:`, error);

  if (error instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(error.errors).map(({ message }) => message);
    res.status(400).json({ message: errors.join(" "), errors });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({ message: "Invalid sponsor ID." });
    return;
  }

  res.status(500).json({ message: `Failed to ${operation} sponsor.` });
};

const sendInputErrors = (
  res: Parameters<RequestHandler>[1],
  errors: string[]
) => {
  res.status(400).json({
    message: errors.join(" "),
    errors,
  });
};

export const createSponsor: RequestHandler = async (req, res) => {
  const { data, errors } = validateSponsorInput(req.body);
  if (errors.length > 0) {
    sendInputErrors(res, errors);
    return;
  }

  try {
    const sponsor = await Sponsor.create(data);
    res.status(201).json(sponsor);
  } catch (error) {
    sendSponsorError(res, "creating", error);
  }
};

export const importSponsors: RequestHandler = async (req, res) => {
  const skip = Array.isArray(req.body?.skip) ? req.body.skip.map(String) : [];

  try {
    const result = await importSponsorBatch(skip);
    if (!result) {
      res.status(502).json({ message: "No sponsors found on the old page." });
      return;
    }
    res.status(200).json(result);
  } catch (error) {
    sendSponsorError(res, "importing", error);
  }
};

export const getSponsors: RequestHandler = async (_req, res) => {
  try {
    const sponsors = await Sponsor.find().lean();
    res.status(200).json(sponsors);
  } catch (error) {
    sendSponsorError(res, "fetching", error);
  }
};

export const updateSponsor: RequestHandler = async (req, res) => {
  const { data, errors } = validateSponsorInput(req.body, true);
  if (errors.length > 0) {
    sendInputErrors(res, errors);
    return;
  }

  try {
    const existingSponsor = await Sponsor.findById(req.params.id).lean();
    if (!existingSponsor) {
      res.status(404).json({ message: "Sponsor not found." });
      return;
    }

    const sponsor = await Sponsor.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    }).lean();

    if (!sponsor) {
      res.status(404).json({ message: "Sponsor not found." });
      return;
    }

    if (existingSponsor.name !== sponsor.name) {
      await renameImagesByTag(
        sponsorImageTag(existingSponsor.name),
        sponsorImageTag(sponsor.name)
      );
    }

    res.status(200).json(sponsor);
  } catch (error) {
    sendSponsorError(res, "updating", error);
  }
};

export const deleteSponsor: RequestHandler = async (req, res) => {
  try {
    const sponsor = await Sponsor.findById(req.params.id);
    if (!sponsor) {
      res.status(404).json({ message: "Sponsor not found." });
      return;
    }

    const failedImageDeletes = await deleteImagesByTag(
      sponsorImageTag(sponsor.name)
    );
    await sponsor.deleteOne();

    res.status(200).json({
      message: "Sponsor deleted successfully.",
      imageCleanupWarning:
        failedImageDeletes > 0
          ? `${failedImageDeletes} image(s) could not be deleted from storage.`
          : undefined,
    });
  } catch (error) {
    sendSponsorError(res, "deleting", error);
  }
};
