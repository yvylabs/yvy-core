import test from "node:test";
import assert from "node:assert/strict";
import { parseByteRange } from "../tiles-worker/src/index.js";

test("parses closed and open-ended byte ranges", () => {
  assert.deepEqual(parseByteRange("bytes=0-99", 1000), { offset: 0, length: 100, end: 99 });
  assert.deepEqual(parseByteRange("bytes=100-", 1000), { offset: 100, length: 900, end: 999 });
});

test("parses suffix ranges and clamps their length", () => {
  assert.deepEqual(parseByteRange("bytes=-50", 1000), { offset: 950, length: 50, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-5000", 1000), { offset: 0, length: 1000, end: 999 });
});

test("rejects malformed, multiple, empty and out-of-bounds ranges", () => {
  for (const value of ["bytes=", "bytes=2-1", "bytes=1000-", "bytes=-0", "bytes=0-1,4-5", "items=0-1"]) {
    assert.deepEqual(parseByteRange(value, 1000), { invalid: true }, value);
  }
});

test("handles a zero-byte object as unsatisfiable", () => {
  assert.deepEqual(parseByteRange("bytes=0-", 0), { invalid: true });
});

function mockEnv() {
  return {
    CORS_ORIGIN: "https://city.example",
    CITY_TILES: {
      async head() { return { size: 10, etag: "archive-etag" }; },
      async get(_key, options) {
        const value = options?.range ? "012" : "0123456789";
        return { body: new Response(value).body };
      },
    },
  };
}

test("serves a byte range with 206 and the exact CORS origin", async () => {
  const request = new Request("https://tiles.example/cerrillos.pmtiles", {
    headers: { Origin: "https://city.example", Range: "bytes=0-2" },
  });
  const response = await (await import("../tiles-worker/src/index.js")).default.fetch(request, mockEnv());
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("Content-Range"), "bytes 0-2/10");
  assert.equal(response.headers.get("Content-Length"), "3");
  assert.equal(response.headers.get("Accept-Ranges"), "bytes");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://city.example");
  assert.equal(await response.text(), "012");
});

test("rejects an unapproved browser origin", async () => {
  const request = new Request("https://tiles.example/cerrillos.pmtiles", {
    headers: { Origin: "https://attacker.example" },
  });
  const response = await (await import("../tiles-worker/src/index.js")).default.fetch(request, mockEnv());
  assert.equal(response.status, 403);
});

test("returns 416 with the full object size for an unsatisfiable range", async () => {
  const request = new Request("https://tiles.example/cerrillos.pmtiles", {
    headers: { Origin: "https://city.example", Range: "bytes=20-" },
  });
  const response = await (await import("../tiles-worker/src/index.js")).default.fetch(request, mockEnv());
  assert.equal(response.status, 416);
  assert.equal(response.headers.get("Content-Range"), "bytes */10");
});
