const DEFAULT_OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const RESPONSE_CACHE_LIMIT = 8;
const responseCache = new Map();

function cacheResult(key, value) {
  responseCache.delete(key);
  responseCache.set(key, value);
  while (responseCache.size > RESPONSE_CACHE_LIMIT) responseCache.delete(responseCache.keys().next().value);
}

export function toGeoJson(elements) {
  const features = [];
  for (const element of elements) {
    const tags = element.tags || {};
    let geometry;
    if (element.type === 'node' && Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
      geometry = { type: 'Point', coordinates: [element.lon, element.lat] };
    } else if (element.type === 'way' && Array.isArray(element.geometry) && element.geometry.length >= 2) {
      const coordinates = element.geometry.map((point) => [point.lon, point.lat]);
      if (coordinates.some(([lon, lat]) => !Number.isFinite(lon) || !Number.isFinite(lat))) continue;
      const closed = coordinates.length >= 4
        && coordinates[0][0] === coordinates.at(-1)[0]
        && coordinates[0][1] === coordinates.at(-1)[1];
      geometry = closed && ['substation', 'plant', 'generator'].includes(tags.power)
        ? { type: 'Polygon', coordinates: [coordinates] }
        : { type: 'LineString', coordinates };
    }
    if (!geometry) continue;
    features.push({
      type: 'Feature',
      id: element.type + '/' + element.id,
      geometry,
      properties: { ...tags, osm_type: element.type, osm_id: element.id },
    });
  }
  return { type: 'FeatureCollection', features };
}

export async function fetchPowerInfrastructure(bounds, signal, options = {}) {
  const south = bounds.getSouth();
  const west = bounds.getWest();
  const north = bounds.getNorth();
  const east = bounds.getEast();
  const bbox = [south, west, north, east].map((value) => value.toFixed(4)).join(',');
  const endpoint = options.endpoint || DEFAULT_OVERPASS_URL;
  const cacheKey = endpoint + '|' + bbox;
  if (responseCache.has(cacheKey)) {
    const cached = responseCache.get(cacheKey);
    responseCache.delete(cacheKey);
    responseCache.set(cacheKey, cached);
    return cached;
  }
  const query = `[out:json][timeout:20];(
    way["power"~"^(line|minor_line|cable)$"](${bbox});
    way["power"~"^(substation|plant|generator)$"](${bbox});
    node["power"~"^(substation|plant|generator|tower|pole)$"](${bbox});
  );out body geom;`;
  const url = new URL(endpoint);
  url.searchParams.set('data', query);
  const controller = new AbortController();
  const relayAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', relayAbort, { once: true });
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs || 25000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('OpenStreetMap Overpass HTTP ' + response.status);
    const payload = await response.json();
    if (payload.remark) throw new Error('Overpass: ' + payload.remark);
    if (!Array.isArray(payload.elements)) throw new Error('Respuesta Overpass inválida');
    const result = toGeoJson(payload.elements);
    cacheResult(cacheKey, result);
    return result;
  } catch (error) {
    if (timedOut) throw new Error('Tiempo de espera agotado consultando Overpass');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', relayAbort);
  }
}
