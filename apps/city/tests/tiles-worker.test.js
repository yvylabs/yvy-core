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
