import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

const serviceName = "catalogo";
const app = createApp({ serviceName, corsOrigin: env.CORS_ORIGIN, logger });

app.listen(env.PORT, () => {
  logger.info({ service: serviceName, port: env.PORT }, "Service started");
});
