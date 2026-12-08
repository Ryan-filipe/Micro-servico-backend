import type { RequestHandler } from "express";

export const createHealthController =
  (serviceName: string): RequestHandler =>
  (_request, response) => {
    response.status(200).json({ status: "ok", service: serviceName });
  };
