import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { app } from "../src/app.js";

test("health endpoint reports API state and database configuration accurately", async () => {
  const response = await request(app).get("/api/health");
  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.ok(["connected", "disconnected", "not_configured"].includes(response.body.services.database));
});

test("unknown API route returns a structured 404", async () => {
  const response = await request(app).get("/api/unknown");
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, "NOT_FOUND");
});
