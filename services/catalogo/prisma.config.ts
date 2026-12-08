import { defineConfig } from "prisma/config";
import { z } from "zod";

const databaseUrlSchema = z.string().url().refine((value) => {
  try {
    const url = new URL(value);
    return ["postgres:", "postgresql:"].includes(url.protocol) && url.username.length > 0 && url.password.length > 0;
  } catch {
    return false;
  }
}, "DATABASE_URL must be a PostgreSQL URL with credentials");

const databaseUrlResult = databaseUrlSchema.optional().safeParse(process.env.DATABASE_URL);

if (!databaseUrlResult.success) {
  throw new Error("DATABASE_URL must be a valid PostgreSQL URL with credentials.");
}

const databaseRequired = process.argv.some((argument) => ["migrate", "db"].includes(argument));
const databaseUrl = databaseUrlResult.data;

if (databaseRequired && !databaseUrl) {
  throw new Error("DATABASE_URL is required for Prisma migration commands.");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations"
  },
  datasource: {
    url: databaseUrl ?? ""
  }
});
