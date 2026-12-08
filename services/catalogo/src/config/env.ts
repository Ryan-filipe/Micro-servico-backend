import { z } from "zod";

const environmentSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),
  CORS_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().refine((value) => {
    try {
      const url = new URL(value);
      return ["postgres:", "postgresql:"].includes(url.protocol) && url.username.length > 0 && url.password.length > 0;
    } catch {
      return false;
    }
  }, "DATABASE_URL must be a PostgreSQL URL with credentials"),
  JWT_PUBLIC_KEY: z
    .string()
    .regex(/^[A-Za-z0-9+/]+={0,2}$/)
    .refine((value) => Buffer.from(value, "base64").toString("utf8").includes("-----BEGIN PUBLIC KEY-----")),
  JWT_ISSUER: z.literal("pedidos"),
  JWT_AUDIENCE: z.literal("micro-servico-api"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
});

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const invalidKeys = result.error.issues
    .map((issue) => issue.path.join("."))
    .join(", ");
  throw new Error(`Invalid environment configuration: ${invalidKeys}`);
}

export const env = result.data;
