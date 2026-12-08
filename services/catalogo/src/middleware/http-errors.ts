import type { ErrorRequestHandler, RequestHandler } from "express";
import type { Logger } from "pino";
import { ProductServiceError } from "../services/product.service.js";

export const notFoundHandler: RequestHandler = (_request, response) => {
  response
    .status(404)
    .json({ error: { code: "NOT_FOUND", message: "Resource not found" } });
};

export const createErrorHandler =
  (logger: Logger): ErrorRequestHandler =>
  (error, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof ProductServiceError) {
      response.status(error.statusCode).json({
        error: { code: error.code, message: error.message },
      });
      return;
    }

    logger.error(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Unhandled request error",
    );
    response
      .status(500)
      .json({
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      });
  };
