import { Contact } from "../model/contact";
import { RequestHandler } from "express";
import { notifyContact } from "../util/contactNotice";
import { RateLimiter } from "../util/rateLimit";

// The form is open to anyone, so each address can only send a few an hour.
const contactByIp = new RateLimiter(60 * 60 * 1000, 8);
const LIMITS = { name: 100, email: 254, message: 5000 } as const;

export const addContact: RequestHandler = async (req, res) => {
  const ip = req.ip ?? "unknown";
  if (contactByIp.waitSeconds(ip) > 0) {
    res
      .status(429)
      .json({ message: "Too many messages. Please try again later." });
    return;
  }
  contactByIp.record(ip);

  // Only the three fields the form has: nothing else is taken from the request.
  const fields = {} as Record<keyof typeof LIMITS, string>;
  for (const key of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const value = req.body?.[key];
    if (typeof value !== "string" || value.trim().length === 0) {
      res.status(400).json({ message: "Please fill in every field." });
      return;
    }
    if (value.length > LIMITS[key]) {
      res.status(400).json({
        message: `Your ${key} is too long (the limit is ${LIMITS[key]} characters).`,
      });
      return;
    }
    fields[key] = value.trim();
  }

  try {
    const newContact = new Contact(fields);
    const savedContact = await newContact.save();

    // The response is saved either way, so a failed email is only logged.
    try {
      await notifyContact({
        ...fields,
        createdAt: (savedContact as { createdAt?: Date }).createdAt,
      });
    } catch (error) {
      console.error("Could not email the contact form notification:", error);
    }

    res.status(201).json(savedContact);
  } catch (error) {
    console.error("Error adding contact: ", error);
    res.status(500).json({
      message: "Error adding contact.",
      error: error,
    });
  }
};

export const getContacts: RequestHandler = async (req, res) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });
    res.status(200).json(contacts);
  } catch (error) {
    console.error("Error fetching contacts: ", error);
    res.status(500).json({
      message: "Error fetching contacts.",
      error: error,
    });
  }
};

export const updateContact: RequestHandler = async (req, res) => {
  try {
    const updates: Record<string, unknown> = {};

    if (typeof req.body.name === "string") {
      updates.name = req.body.name;
    }
    if (typeof req.body.email === "string") {
      updates.email = req.body.email;
    }
    if (typeof req.body.message === "string") {
      updates.message = req.body.message;
    }
    if (typeof req.body.resolved === "boolean") {
      updates.resolved = req.body.resolved;
    }

    const contact = await Contact.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!contact) {
      res.status(404).json({ message: "Contact response not found" });
      return;
    }

    res.status(200).json(contact);
  } catch (error) {
    console.error("Error updating contact: ", error);
    res.status(500).json({
      message: "Error updating contact.",
      error: error,
    });
  }
};

export const deleteContact: RequestHandler = async (req, res) => {
  try {
    const contact = await Contact.findByIdAndDelete(req.params.id);

    if (!contact) {
      res.status(404).json({ message: "Contact response not found" });
      return;
    }

    res.status(200).json({ message: "Contact response deleted" });
  } catch (error) {
    console.error("Error deleting contact: ", error);
    res.status(500).json({
      message: "Error deleting contact.",
      error: error,
    });
  }
};
