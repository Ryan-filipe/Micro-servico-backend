import type { ErrorRequestHandler, RequestHandler } from "express";
import type { Logger } from "pino";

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

    if (
      typeof error === "object" &&
      error !== null &&
      "type" in error &&
      error.type === "entity.parse.failed"
    ) {
      response.status(400).json({
        error: { code: "INVALID_JSON", message: "Invalid JSON body" },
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
