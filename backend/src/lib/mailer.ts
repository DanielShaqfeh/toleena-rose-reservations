import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Resolves to true once the message was handed to a mail server. */
export interface Mailer {
  send(message: MailMessage): Promise<boolean>;
}

class SmtpMailer implements Mailer {
  private transporter: Transporter | undefined;

  private get transport(): Transporter {
    this.transporter ??= nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER && env.SMTP_PASS ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    return this.transporter;
  }

  async send(message: MailMessage): Promise<boolean> {
    await this.transport.sendMail({ from: env.MAIL_FROM, ...message });
    return true;
  }
}

/** Development fallback when SMTP is not configured: prints the message instead of sending it. */
class ConsoleMailer implements Mailer {
  async send(message: MailMessage): Promise<boolean> {
    logger.warn({ to: message.to, subject: message.subject, body: message.text }, "SMTP not configured; email not sent");
    return false;
  }
}

let mailer: Mailer = env.SMTP_HOST && env.MAIL_FROM ? new SmtpMailer() : new ConsoleMailer();

export function setMailer(next: Mailer): void {
  mailer = next;
}

/** Sends an email; failures are logged and reported as `false` so callers can fall back. */
export async function sendEmail(message: MailMessage): Promise<boolean> {
  try {
    return await mailer.send(message);
  } catch (error) {
    logger.error({ err: error, to: message.to, subject: message.subject }, "Failed to send email");
    return false;
  }
}
