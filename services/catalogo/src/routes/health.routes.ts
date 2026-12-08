import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";

export const createHealthRouter = (serviceName: string): Router => {
  const router = Router();
  router.get("/health", createHealthController(serviceName));
  return router;
};
