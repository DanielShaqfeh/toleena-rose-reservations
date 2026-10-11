import { beforeEach } from "vitest";
import { setMailer, type MailMessage } from "../src/lib/mailer.js";

export const sentMail: MailMessage[] = [];

setMailer({
  async send(message) {
    sentMail.push(message);
    return true;
  },
});

beforeEach(() => {
  sentMail.length = 0;
});

export function linkIn(message: MailMessage): { path: string; token: string } {
  const match = message.text.match(/\/(accept-invite|reset-password)\/([A-Za-z0-9_-]+)/);
  if (!match) throw new Error("No link found in email");
  return { path: match[1]!, token: match[2]! };
}
