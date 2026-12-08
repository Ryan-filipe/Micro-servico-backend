import { Router } from "express";
import type { ProductService } from "../services/product.service.js";
import { createProductController } from "../controllers/product.controller.js";
import { createJwtAuthentication, requireAdmin } from "../middleware/jwt-auth.js";

export const createProductRouter = (service: ProductService, publicKey: string): Router => {
  const router = Router();
  const controller = createProductController(service);
  const authenticate = createJwtAuthentication(publicKey);

  router.get("/", controller.list);
  router.get("/:productId", controller.get);
  router.post("/", authenticate, requireAdmin, controller.create);
  router.patch("/:productId", authenticate, requireAdmin, controller.update);
  router.delete("/:productId", authenticate, requireAdmin, controller.remove);
  return router;
};
