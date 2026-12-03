import test from 'node:test';
import assert from 'node:assert/strict';
import { toGeoJson } from '../src/data/power.js';

test('converts OSM power lines to GeoJSON LineString features', () => {
  const result = toGeoJson([{
    type: 'way',
    id: 101,
    tags: { power: 'line', voltage: '132000', name: 'Línea de prueba' },
    geometry: [{ lon: -65.5, lat: -25.4 }, { lon: -65.49, lat: -25.39 }],
  }]);
  assert.equal(result.type, 'FeatureCollection');
  assert.equal(result.features.length, 1);
  assert.equal(result.features[0].geometry.type, 'LineString');
  assert.deepEqual(result.features[0].geometry.coordinates[0], [-65.5, -25.4]);
  assert.equal(result.features[0].properties.voltage, '132000');
  assert.equal(result.features[0].id, 'way/101');
});

test('converts closed substation ways to Polygon features', () => {
  const ring = [
    { lon: -65.5, lat: -25.4 }, { lon: -65.49, lat: -25.4 },
    { lon: -65.49, lat: -25.39 }, { lon: -65.5, lat: -25.4 },
  ];
  const result = toGeoJson([{ type: 'way', id: 202, tags: { power: 'substation' }, geometry: ring }]);
  assert.equal(result.features[0].geometry.type, 'Polygon');
  assert.equal(result.features[0].geometry.coordinates[0].length, 4);
});

test('converts mapped power nodes to Point features and ignores invalid geometry', () => {
  const result = toGeoJson([
    { type: 'node', id: 303, lat: -25.4, lon: -65.5, tags: { power: 'tower' } },
    { type: 'way', id: 404, tags: { power: 'line' }, geometry: [{ lon: -65.5, lat: -25.4 }] },
  ]);
  assert.equal(result.features.length, 1);
  assert.equal(result.features[0].geometry.type, 'Point');
  assert.deepEqual(result.features[0].geometry.coordinates, [-65.5, -25.4]);
});

test('rejects ways with non-finite coordinates', () => {
  const result = toGeoJson([{
    type: 'way',
    id: 505,
    tags: { power: 'line' },
    geometry: [{ lon: -65.5, lat: -25.4 }, { lon: null, lat: -25.39 }],
  }]);
  assert.equal(result.features.length, 0);
});

test('reuses cached Overpass responses for the same extent and endpoint', async () => {
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests += 1;
    return { ok: true, json: async () => ({ elements: [] }) };
  };
  const bounds = {
    getSouth: () => -25.40123,
    getWest: () => -65.50123,
    getNorth: () => -25.39123,
    getEast: () => -65.49123,
  };
  try {
    const { fetchPowerInfrastructure } = await import('../src/data/power.js');
    const options = { endpoint: 'https://overpass.example.test/api/interpreter', timeoutMs: 1000 };
    const first = await fetchPowerInfrastructure(bounds, undefined, options);
    const second = await fetchPowerInfrastructure(bounds, undefined, options);
    assert.equal(requests, 1);
    assert.equal(first, second);
    assert.equal(first.features.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

import { municipality } from '../src/config/municipality.js';

test('municipal map opens on the urban center of San José de los Cerrillos', () => {
  const [longitude, latitude] = municipality.center;
  assert.ok(longitude > -65.6 && longitude < -65.3, 'longitude is within the Cerrillos urban area');
  assert.ok(latitude > -25.0 && latitude < -24.8, 'latitude is within the Cerrillos urban area');
  assert.ok(Math.abs(longitude - (-65.48803)) < 0.001);
  assert.ok(Math.abs(latitude - (-24.90372)) < 0.001);
});

import { getOvertureTilesetUrl } from '../src/data/overture.js';

test('accepts same-origin static PMTiles and public HTTPS endpoints', () => {
  assert.equal(getOvertureTilesetUrl('/data/cerrillos-buildings.pmtiles'), '/data/cerrillos-buildings.pmtiles');
  assert.equal(getOvertureTilesetUrl('https://data.example.org/cerrillos.pmtiles'), 'https://data.example.org/cerrillos.pmtiles');
  assert.equal(getOvertureTilesetUrl('//data.example.org/cerrillos.pmtiles'), null);
  assert.equal(getOvertureTilesetUrl(''), null);
  assert.equal(getOvertureTilesetUrl(undefined), null);
  assert.equal(getOvertureTilesetUrl('http://data.example.org/cerrillos.pmtiles'), null);
  assert.equal(getOvertureTilesetUrl('https://user:secret@data.example.org/cerrillos.pmtiles'), null);
  assert.equal(getOvertureTilesetUrl('https://data.example.org/cerrillos.geojson'), null);
  assert.equal(getOvertureTilesetUrl('not a url'), null);
});

import { classifyOvertureVerticalEvidence } from '../src/data/overture.js';

test('prefers source height and preserves the minimum vertical offset', () => {
  assert.deepEqual(classifyOvertureVerticalEvidence({ height: 12.5, min_height: 2 }), {
    kind: 'source-height',
    height: 12.5,
    label: 'Altura de fuente: 12.5 m',
    base: 2,
  });
});

test('labels floor-derived height as an estimate and caps implausible extrusion', () => {
  const result = classifyOvertureVerticalEvidence({ num_floors: 30 });
  assert.equal(result.kind, 'estimated-levels');
  assert.equal(result.height, 80);
  assert.equal(result.label, 'Estimación: 30 niveles × 3,2 m · visualización limitada a 80 m');
});

test('uses an explicitly illustrative fallback when vertical evidence is absent', () => {
  assert.deepEqual(classifyOvertureVerticalEvidence({}), {
    kind: 'illustrative',
    height: 3.2,
    label: 'Volumen ilustrativo: 3,2 m',
    base: 0,
  });
});

test('does not treat zero, negative or non-numeric attributes as vertical evidence', () => {
  const result = classifyOvertureVerticalEvidence({ height: 0, num_floors: -2, min_height: 'unknown' });
  assert.equal(result.kind, 'illustrative');
  assert.equal(result.height, 3.2);
  assert.equal(result.base, 0);
});

test('discloses when a source height is visually capped', () => {
  const result = classifyOvertureVerticalEvidence({ height: 120, min_height: 90 });
  assert.equal(result.kind, 'source-height');
  assert.equal(result.height, 80);
  assert.equal(result.base, 0);
  assert.match(result.label, /visualización limitada a 80 m/);
});
