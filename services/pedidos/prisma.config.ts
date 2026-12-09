import { resolve } from "node:path";
import { defineConfig } from "prisma/config";
import { z } from "zod";

try {
  process.loadEnvFile(resolve("../../.env"));
} catch (error) {
  if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") {
    throw error;
  }
}

const databaseUrlSchema = z.string().url().refine((value) => {
  try {
    const url = new URL(value);
    return ["postgres:", "postgresql:"].includes(url.protocol) && url.username.length > 0 && url.password.length > 0;
  } catch {
    return false;
  }
}, "PEDIDOS_DATABASE_URL must be a PostgreSQL URL with credentials");

const databaseUrlResult = databaseUrlSchema.optional().safeParse(process.env.PEDIDOS_DATABASE_URL);
if (!databaseUrlResult.success) {
  throw new Error("PEDIDOS_DATABASE_URL must be a valid PostgreSQL URL with credentials.");
}

const databaseRequired = process.argv.some((argument) => ["migrate", "db"].includes(argument));
const databaseUrl = databaseUrlResult.data;
if (databaseRequired && !databaseUrl) {
  throw new Error("PEDIDOS_DATABASE_URL is required for Prisma migration commands.");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: databaseUrl ?? "" },
});
