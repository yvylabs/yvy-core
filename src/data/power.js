const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export function toGeoJson(elements) {
  const features = [];
  for (const element of elements) {
    const tags = element.tags || {};
    let geometry;
    if (element.type === 'node' && Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
      geometry = { type: 'Point', coordinates: [element.lon, element.lat] };
    } else if (element.type === 'way' && Array.isArray(element.geometry) && element.geometry.length >= 2) {
      const coordinates = element.geometry.map((point) => [point.lon, point.lat]);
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

export async function fetchPowerInfrastructure(bounds, signal) {
  const south = bounds.getSouth();
  const west = bounds.getWest();
  const north = bounds.getNorth();
  const east = bounds.getEast();
  const bbox = [south, west, north, east].join(',');
  const query = `[out:json][timeout:20];(
    way["power"~"^(line|minor_line|cable)$"](${bbox});
    way["power"~"^(substation|plant|generator)$"](${bbox});
    node["power"~"^(substation|plant|generator|tower|pole)$"](${bbox});
  );out body geom;`;
  const url = new URL(OVERPASS_URL);
  url.searchParams.set('data', query);
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('OpenStreetMap Overpass HTTP ' + response.status);
  const payload = await response.json();
  if (!Array.isArray(payload.elements)) throw new Error('Respuesta Overpass inválida');
  return toGeoJson(payload.elements);
}
