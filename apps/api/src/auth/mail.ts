import nodemailer from "nodemailer";

interface AuthEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendAuthEmail(message: AuthEmail): Promise<void> {
  const host = process.env.SMTP_HOST?.trim();

  if (!host) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_HOST must be configured in production.");
    }
    console.info("[CHANGE V development email]", {
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
    return;
  }

  const port = Number(process.env.SMTP_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        }
      : undefined,
  });

  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? "CHANGE V <no-reply@example.test>",
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}
