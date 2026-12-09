import pino from "pino";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

const app = createApp({
  serviceName: "catalogo",
  corsOrigin: "http://localhost:3000",
  logger: pino({ level: "silent" }),
});

describe("catalogo HTTP foundation", () => {
  it("reports the service health", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", service: "catalogo" });
  });

  it("returns a generic 404 for unknown routes", async () => {
    const response = await request(app).get("/not-a-route");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(response.text).not.toContain("stack");
  });

  it("returns a generic 400 for malformed JSON before route matching", async () => {
    for (const path of ["/health", "/not-a-route"]) {
      const response = await request(app)
        .post(path)
        .set("Content-Type", "application/json")
        .send('{"name":');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: "INVALID_JSON", message: "Invalid JSON body" },
      });
      expect(response.text).not.toContain("Unexpected");
      expect(response.text).not.toContain("body-parser");
    }
  });
});
