import { z } from "zod";

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),
  CORS_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().url().refine((value) => {
    try {
      const url = new URL(value);
      return ["postgres:", "postgresql:"].includes(url.protocol) && url.username.length > 0 && url.password.length > 0;
    } catch {
      return false;
    }
  }, "DATABASE_URL must be a PostgreSQL URL with credentials"),
  CATALOG_BASE_URL: z.string().url().refine((value) => {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  }, "CATALOG_BASE_URL must use HTTP or HTTPS"),
  JWT_PRIVATE_KEY_PATH: z.string().trim().min(1),
  JWT_ISSUER: z.literal("pedidos"),
  JWT_AUDIENCE: z.literal("micro-servico-api"),
  JWT_EXPIRATION_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
});

const result = environmentSchema.safeParse({
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL ?? process.env.PEDIDOS_DATABASE_URL,
});

if (!result.success) {
  const invalidKeys = result.error.issues
    .map((issue) => issue.path.join("."))
    .join(", ");
  throw new Error(`Invalid environment configuration: ${invalidKeys}`);
}

export const env = result.data;
