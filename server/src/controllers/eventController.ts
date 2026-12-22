import { Event } from "../model/event";
import { RequestHandler } from "express";
import type { QueryFilter } from "mongoose";
import { isAdminRequest } from "../middlewares/adminGuard";
import { eventYear, moveGalleryPhotos } from "../util/galleryPhotos";
import { deleteImagesByTag } from "../util/imageCleanup";
import {
  EventQuestionError,
  validateQuestionSettings,
} from "../util/eventQuestions";

const normaliseStatus = (value?: string) => {
  if (!value) return null;

  return value.trim().toLowerCase();
};

const cleanSignUpUrl = (value: unknown) => {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return "";
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:" ? text : null;
  } catch {
    return null;
  }
};

export const addEvent: RequestHandler = async (req, res, next) => {
  try {
    validateQuestionSettings(req.body);
    req.body.status = normaliseStatus(req.body.status);
    req.body.registrationRequired = req.body.registrationRequired !== false;
    const signUpUrl = cleanSignUpUrl(req.body.signUpUrl);
    if (req.body.registrationRequired) {
      delete req.body.signUpUrl;
    } else if (!signUpUrl) {
      return res.status(400).json({
        message: "Enter the web address (starting with https://) to sign up.",
      });
    } else {
      req.body.signUpUrl = signUpUrl;
    }
    // New events keep their photos private until an admin publishes them.
    req.body.photosPublished = false;
    delete req.body.photosPublishAt;

    const newEvent = new Event(req.body);
    newEvent.imageUrl = `event-image:${newEvent._id}`;
    const savedEvent = await newEvent.save();
    res.status(201).json(savedEvent);
  } catch (err) {
    if (err instanceof EventQuestionError)
      return res.status(400).json({ message: err.message });
    console.error("[!] Error adding event: ", err);
    res.status(500).json({
      message: "Error adding event.",
      error: err,
    });
  }
};

export const updateEvent: RequestHandler = async (req, res, _next) => {
  try {
    validateQuestionSettings(req.body);
    const allowedFields = [
      "title",
      "description",
      "datetime",
      "location",
      "price",
      "capacity",
      "releaseDatetime",
      "infoReleaseDatetime",
      "photosPublished",
      "photosPublishAt",
      "registrationRequired",
      "signUpUrl",
      "groupBuddyEnabled",
      "dietaryRequirementsEnabled",
      "customQuestions",
      "gallerySort",
    ] as const;

    const updates: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (field in req.body) {
        updates[field] = req.body[field];
      }
    }

    if ("status" in req.body) {
      updates.status = normaliseStatus(req.body.status);
    }

    if ("registrationRequired" in req.body) {
      updates.registrationRequired = req.body.registrationRequired !== false;
    }

    if ("registrationRequired" in req.body || "signUpUrl" in req.body) {
      const existing = await Event.findById(req.params.id)
        .select("registrationRequired signUpUrl")
        .lean();
      const needsUrl =
        "registrationRequired" in req.body
          ? req.body.registrationRequired === false
          : existing?.registrationRequired === false;
      if (needsUrl) {
        const signUpUrl = cleanSignUpUrl(
          "signUpUrl" in req.body ? req.body.signUpUrl : existing?.signUpUrl
        );
        if (!signUpUrl) {
          return res.status(400).json({
            message:
              "Enter the web address (starting with https://) to sign up.",
          });
        }
        updates.signUpUrl = signUpUrl;
      } else {
        updates.signUpUrl = "";
      }
    }

    if ("photosPublished" in updates) {
      updates.photosPublished = updates.photosPublished === true;
    }
    if ("photosPublishAt" in updates && updates.photosPublishAt !== null) {
      const at = new Date(String(updates.photosPublishAt));
      if (Number.isNaN(at.getTime())) {
        return res.status(400).json({ message: "Invalid publish date." });
      }
      updates.photosPublishAt = at;
    }

    const before = await Event.findById(req.params.id).lean();
    const updatedEvent = await Event.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    }).lean();

    if (!updatedEvent) {
      return res.status(404).json({ message: "Event not found." });
    }

    // The photos belong to the event's title and year, so they move with it.
    if (before) {
      try {
        await moveGalleryPhotos(
          { title: before.title, year: eventYear(before.datetime) },
          { title: updatedEvent.title, year: eventYear(updatedEvent.datetime) }
        );
      } catch (moveError) {
        console.error("[!] Could not move event photos: ", moveError);
      }
    }

    res.status(200).json(updatedEvent);
  } catch (err) {
    if (err instanceof EventQuestionError)
      return res.status(400).json({ message: err.message });
    console.error("[!] Error updating event: ", err);
    res.status(500).json({
      message: "Error updating event.",
      error: err,
    });
  }
};

export const deleteEvent: RequestHandler = async (req, res, _next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: "Event not found." });
    }

    let failedImageDeletes = event.imageUrl?.startsWith("event-image:")
      ? await deleteImagesByTag(event.imageUrl)
      : 0;
    // The thumbnail is stored under its own tag.
    failedImageDeletes += await deleteImagesByTag(
      `event-thumbnail:${event._id}`
    );
    await event.deleteOne();

    res.status(200).json({
      message: "Event deleted successfully.",
      imageCleanupWarning:
        failedImageDeletes > 0
          ? `${failedImageDeletes} image(s) could not be deleted from storage.`
          : undefined,
    });
  } catch (err) {
    console.error("[!] Error deleting event and image: ", err);
    res.status(500).json({
      message: "Error deleting event and image.",
      error: err,
    });
  }
};

export const getEventById: RequestHandler = async (req, res, _next) => {
  try {
    const event = await Event.findById(req.params.id).lean();
    if (!event) {
      return res.status(404).json({ message: "Event not found." });
    }

    const isAdmin = await isAdminRequest(req);
    // Event info shows from infoReleaseDatetime (older events: releaseDatetime).
    const showFrom =
      event.infoReleaseDatetime === undefined
        ? event.releaseDatetime
        : event.infoReleaseDatetime;
    const isReleased = !showFrom || showFrom <= new Date();

    if (!isAdmin && !isReleased) {
      // Unreleased events do not exists to non-admins.
      return res.status(404).json({ message: "Event not found." });
    }

    res.status(200).json(event);
  } catch (err) {
    console.error("[!] Error fetching event: ", err);
    res.status(500).json({
      message: "Error fetching event.",
      error: err,
    });
  }
};

// Helper function: format a Date object to a string with YYYY-MM-DD format in NZ timezone
function getNZDateString(date: Date): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Pacific/Auckland",
  }).format(date);
}

export const getAllEvents: RequestHandler = async (req, res, _next) => {
  try {
    const now = new Date();
    const isAdmin = await isAdminRequest(req);

    const filter: QueryFilter<any> = isAdmin
      ? {}
      : {
          $or: [
            { infoReleaseDatetime: { $lte: now } },
            // saved with no info release date: show straight away
            { infoReleaseDatetime: { $type: "null" } },
            // saved before infoReleaseDatetime existed: use the old date
            {
              infoReleaseDatetime: { $exists: false },
              $or: [
                { releaseDatetime: null },
                { releaseDatetime: { $lte: now } },
              ],
            },
          ],
        };

    const events = await Event.find(filter).sort({ datetime: 1 }).lean();

    const todayNZ = getNZDateString(now);

    const mappedEvents = events.reduce<{ upcoming: any[]; past: any[] }>(
      (acc, event) => {
        const formattedEvent = {
          ...event,
          id: event._id,
        };

        const eventDate = new Date(event.datetime);

        // Legacy/malformed objects without a usable datetime will be treated as a past event
        if (Number.isNaN(eventDate.getTime())) {
          acc.past.push(formattedEvent);
          return acc;
        }

        const eventDateNZ = getNZDateString(eventDate);

        if (eventDateNZ >= todayNZ) {
          acc.upcoming.push(formattedEvent);
        } else {
          acc.past.push(formattedEvent);
        }

        return acc;
      },
      { upcoming: [], past: [] }
    );

    // reverse the past events to have the most recent first
    mappedEvents.past.reverse();

    res.status(200).json(mappedEvents);
  } catch (err) {
    console.error("[!] Error fetching events: ", err);
    res.status(500).json({
      message: "Error fetching events.",
      error: err,
    });
  }
};
