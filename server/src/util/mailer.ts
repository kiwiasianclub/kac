// Sends email through Resend (https://resend.com), over plain HTTPS so there is
// nothing extra to install. Set RESEND_API_KEY and MAIL_FROM (for example
// "Kiwi Asian Club <no-reply@kiwiasianclub.com>") as secrets on the API app.
// Swapping to another provider only means changing this one function.
export type Mail = {
  to: string;
  // Where a reply goes, when it should not go to the sending address.
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
};

export const sendMail = async (mail: Mail) => {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) {
    throw new Error(
      "Email is not set up: RESEND_API_KEY or MAIL_FROM is missing."
    );
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [mail.to],
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new Error(`Email provider answered ${response.status}: ${detail}`);
  }
};
