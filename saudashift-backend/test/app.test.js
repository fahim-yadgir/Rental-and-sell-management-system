import test from "node:test";
import assert from "node:assert/strict";
import { app } from "../src/app.js";

const env = { APP_ENV: "test", FRONTEND_ORIGIN: "http://localhost:5173" };
const call = (path, init) => app.request(path, init, env);

test("health responds with security headers", async () => {
  const res = await call("/api/v1/health");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).data.status, "ok");
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
});

test("unknown route returns a JSON 404", async () => {
  const res = await call("/api/v1/nope");
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, "NOT_FOUND");
});

test("changes from another origin are blocked", async () => {
  const res = await call("/api/v1/health", { method: "POST", headers: { Origin: "https://evil.example" } });
  assert.equal(res.status, 403);
});

test("CORS allows only the frontend", async () => {
  const res = await call("/api/v1/health", { headers: { Origin: env.FRONTEND_ORIGIN } });
  assert.equal(res.headers.get("access-control-allow-origin"), env.FRONTEND_ORIGIN);
});

test("large bodies are rejected", async () => {
  const res = await call("/api/v1/health", {
    method: "POST",
    headers: { Origin: env.FRONTEND_ORIGIN, "Content-Type": "text/plain", "Content-Length": "200000" },
    body: "x".repeat(200000),
  });
  assert.equal(res.status, 413);
});
