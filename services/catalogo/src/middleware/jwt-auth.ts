import { importSPKI, jwtVerify } from "jose";
import type { RequestHandler } from "express";

export interface AuthenticatedUser {
  sub: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedUser;
    }
  }
}

export const createJwtAuthentication = (publicKey: string): RequestHandler => {
  const keyPromise = importSPKI(publicKey, "RS256");

  return async (request, response, next) => {
    const authorization = request.header("authorization");
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      response.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Authentication required" },
      });
      return;
    }

    try {
      const { payload } = await jwtVerify(token, await keyPromise, {
        algorithms: ["RS256"],
        issuer: "pedidos",
        audience: "micro-servico-api",
        requiredClaims: ["sub", "role", "iss", "aud", "exp"],
      });
      if (typeof payload.sub !== "string" || typeof payload.role !== "string") {
        throw new Error("Invalid token claims");
      }
      request.auth = { sub: payload.sub, role: payload.role };
      next();
    } catch {
      response.status(401).json({
        error: { code: "UNAUTHORIZED", message: "Invalid authentication token" },
      });
    }
  };
};

export const requireAdmin: RequestHandler = (request, response, next) => {
  if (request.auth?.role !== "admin") {
    response.status(403).json({
      error: { code: "FORBIDDEN", message: "Administrator role required" },
    });
    return;
  }
  next();
};
