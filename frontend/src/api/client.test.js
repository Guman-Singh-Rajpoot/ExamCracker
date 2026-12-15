import test from "node:test";
import assert from "node:assert/strict";
import { resolveApiBase, buildApiUrl } from "./client.js";

test("resolveApiBase defaults to Render backend in production when empty", () => {
  assert.equal(
    resolveApiBase("", true),
    "https://examcracker-backend-rkl5.onrender.com",
  );
  assert.equal(resolveApiBase("", false), "");
});

test("resolveApiBase strips query strings like ?utm_source=chatgpt.com and trailing slashes", () => {
  assert.equal(
    resolveApiBase("https://examcracker-backend-rkl5.onrender.com/?utm_source=chatgpt.com", true),
    "https://examcracker-backend-rkl5.onrender.com",
  );
  assert.equal(
    resolveApiBase("examcracker-backend-rkl5.onrender.com/", true),
    "https://examcracker-backend-rkl5.onrender.com",
  );
});

test("buildApiUrl constructs exact registration and auth URLs", () => {
  const base = resolveApiBase("https://examcracker-backend-rkl5.onrender.com", true);
  assert.equal(
    buildApiUrl("/api/auth/register/", base),
    "https://examcracker-backend-rkl5.onrender.com/api/auth/register/",
  );
  assert.equal(
    buildApiUrl("api/auth/login/", base),
    "https://examcracker-backend-rkl5.onrender.com/api/auth/login/",
  );
});
