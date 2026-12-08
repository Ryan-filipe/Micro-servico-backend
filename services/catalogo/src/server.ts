import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { PrismaProductRepository } from "./repositories/product.repository.js";
import { ProductService } from "./services/product.service.js";

const serviceName = "catalogo";
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});
const productService = new ProductService(new PrismaProductRepository(prisma));
const jwtPublicKey = Buffer.from(env.JWT_PUBLIC_KEY, "base64").toString("utf8");
const app = createApp({
  serviceName,
  corsOrigin: env.CORS_ORIGIN,
  logger,
  productService,
  jwtPublicKey,
});

app.listen(env.PORT, () => {
  logger.info({ service: serviceName, port: env.PORT }, "Service started");
});
