import { sendMail } from "./mailer";

// Who is told when someone uses the contact form. Set CONTACT_NOTIFY_EMAIL on
// the API app to send it somewhere else.
const notifyAddress = () =>
  process.env.CONTACT_NOTIFY_EMAIL || "kiwiasian@gmail.com";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// One line, no control characters, so it is safe in a subject.
const oneLine = (value: string, max: number) =>
  value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .trim()
    .slice(0, max);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sentAt = (date: Date) => {
  try {
    return date.toLocaleString("en-NZ", {
      timeZone: "Pacific/Auckland",
      dateStyle: "full",
      timeStyle: "short",
    });
  } catch {
    return date.toISOString();
  }
};

// Emails the club's inbox about a new contact form response. Replying to it
// answers the person who wrote in.
export const notifyContact = async (contact: {
  name: string;
  email: string;
  message: string;
  createdAt?: Date;
}) => {
  const when = sentAt(contact.createdAt ?? new Date());
  const replyTo = EMAIL_PATTERN.test(contact.email) ? contact.email : undefined;
  const adminLink = `${process.env.CLIENT_URL}/admin`;

  await sendMail({
    to: notifyAddress(),
    replyTo,
    subject: `New contact form message from ${oneLine(contact.name, 60)}`,
    text: [
      "Someone used the contact form on the KAC website.",
      "",
      `Name: ${contact.name}`,
      `Email: ${contact.email}`,
      `Sent: ${when}`,
      "",
      "Message:",
      contact.message,
      "",
      replyTo
        ? "Reply to this email to answer them directly."
        : "Their email address does not look valid, so replying will not reach them.",
      `All responses: ${adminLink}`,
    ].join("\n"),
    html: `<p>Someone used the contact form on the KAC website.</p>
<table style="border-collapse:collapse">
<tr><td style="padding:2px 12px 2px 0;color:#6b7280">Name</td><td>${escapeHtml(contact.name)}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6b7280">Email</td><td>${escapeHtml(contact.email)}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#6b7280">Sent</td><td>${escapeHtml(when)}</td></tr>
</table>
<p style="margin:16px 0 4px;color:#6b7280">Message</p>
<div style="white-space:pre-wrap;padding:12px 16px;background:#faf3d1;border-radius:8px">${escapeHtml(contact.message)}</div>
<p style="color:#6b7280">${
      replyTo
        ? "Reply to this email to answer them directly."
        : "Their email address does not look valid, so replying will not reach them."
    }<br><a href="${escapeHtml(adminLink)}">See all responses</a></p>`,
  });
};
