const OBJECT_KEY = "city/cerrillos-buildings.pmtiles";
const CONTENT_TYPE = "application/vnd.pmtiles";
const CACHE_CONTROL = "public, max-age=300";

export function parseByteRange(header, size) {
  if (!header) return null;
  if (!Number.isSafeInteger(size) || size < 0) return { invalid: true };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return { invalid: true };

  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || size === 0) return { invalid: true };
    const length = Math.min(suffixLength, size);
    return { offset: size - length, length, end: size - 1 };
  }

  const offset = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(requestedEnd) || offset < 0 || requestedEnd < offset || offset >= size) {
    return { invalid: true };
  }
  const end = Math.min(requestedEnd, size - 1);
  return { offset, length: end - offset + 1, end };
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, If-Range, If-None-Match",
    "Access-Control-Expose-Headers": "Accept-Ranges, Content-Length, Content-Range, ETag",
    "Vary": "Origin",
  });
  if (origin && env.CORS_ORIGIN && origin === env.CORS_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const method = request.method;
    const headers = corsHeaders(request, env);
    const origin = request.headers.get("Origin");

    if (origin && (!env.CORS_ORIGIN || origin !== env.CORS_ORIGIN)) {
      return new Response("Origin not allowed", { status: 403, headers });
    }
    if (method === "OPTIONS") {
      headers.set("Access-Control-Max-Age", "86400");
      return new Response(null, { status: 204, headers });
    }
    if (method !== "GET" && method !== "HEAD") {
      headers.set("Allow", "GET, HEAD, OPTIONS");
      return new Response("Method not allowed", { status: 405, headers });
    }

    const metadata = await env.CITY_TILES.head(OBJECT_KEY);
    if (!metadata) return new Response("Tile archive not found", { status: 404, headers });

    const size = metadata.size;
    headers.set("Accept-Ranges", "bytes");
    headers.set("Content-Type", CONTENT_TYPE);
    headers.set("Cache-Control", CACHE_CONTROL);
    if (metadata.httpEtag || metadata.etag) headers.set("ETag", metadata.httpEtag || metadata.etag);

    if (method === "HEAD") {
      headers.set("Content-Length", String(size));
      return new Response(null, { status: 200, headers });
    }

    const rangeHeader = request.headers.get("Range");
    if (rangeHeader) {
      const range = parseByteRange(rangeHeader, size);
      if (!range || range.invalid) {
        headers.set("Content-Range", `bytes */${size}`);
        return new Response(null, { status: 416, headers });
      }
      const ranged = await env.CITY_TILES.get(OBJECT_KEY, {
        range: { offset: range.offset, length: range.length },
      });
      if (!ranged) return new Response("Tile archive not found", { status: 404, headers });
      headers.set("Content-Length", String(range.length));
      headers.set("Content-Range", `bytes ${range.offset}-${range.end}/${size}`);
      return new Response(ranged.body, { status: 206, headers });
    }

    const object = await env.CITY_TILES.get(OBJECT_KEY);
    if (!object) return new Response("Tile archive not found", { status: 404, headers });
    headers.set("Content-Length", String(size));
    return new Response(object.body, { status: 200, headers });
  },
};
