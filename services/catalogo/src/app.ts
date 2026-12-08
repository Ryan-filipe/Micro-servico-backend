import cors from "cors";
import express from "express";
import helmet from "helmet";
import type { Logger } from "pino";
import {
  createErrorHandler,
  notFoundHandler,
} from "./middleware/http-errors.js";
import { createHealthRouter } from "./routes/health.routes.js";
import { createProductRouter } from "./routes/product.routes.js";
import type { ProductService } from "./services/product.service.js";

interface AppOptions {
  serviceName: string;
  corsOrigin: string;
  logger: Logger;
  productService?: ProductService;
  jwtPublicKey?: string;
}

export const createApp = ({
  serviceName,
  corsOrigin,
  logger,
  productService,
  jwtPublicKey,
}: AppOptions): express.Express => {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: "1mb" }));
  app.use((request, response, next) => {
    const startedAt = performance.now();
    response.on("finish", () => {
      logger.info(
        {
          method: request.method,
          statusCode: response.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        },
        "HTTP request completed",
      );
    });
    next();
  });

  app.use(createHealthRouter(serviceName));
  if (productService && jwtPublicKey) {
    app.use("/products", createProductRouter(productService, jwtPublicKey));
  }
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
};
