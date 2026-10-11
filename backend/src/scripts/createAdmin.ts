import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, pool } from "../db/client.js";
import { users } from "../db/schema.js";
import { hashPassword, passwordSchema } from "../lib/password.js";

const input = z.object({
  ADMIN_EMAIL: z.string().trim().toLowerCase().email(),
  ADMIN_NAME: z.string().trim().min(1).max(120),
  ADMIN_PASSWORD: passwordSchema,
});

async function main(): Promise<void> {
  const parsed = input.safeParse(process.env);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) console.error(`${issue.path.join(".")}: ${issue.message}`);
    console.error("Set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD in the environment.");
    process.exitCode = 1;
    return;
  }

  const { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } = parsed.data;
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, ADMIN_EMAIL)).limit(1);
  if (existing) {
    console.error(`A user with email ${ADMIN_EMAIL} already exists.`);
    process.exitCode = 1;
    return;
  }

  await db.insert(users).values({
    name: ADMIN_NAME,
    email: ADMIN_EMAIL,
    role: "admin",
    status: "active",
    passwordHash: await hashPassword(ADMIN_PASSWORD),
  });
  console.log(`Admin account created for ${ADMIN_EMAIL}.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
