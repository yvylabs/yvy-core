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

test('accepts only public HTTPS PMTiles endpoints', () => {
  assert.equal(getOvertureTilesetUrl('https://data.example.org/cerrillos.pmtiles'), 'https://data.example.org/cerrillos.pmtiles');
  assert.equal(getOvertureTilesetUrl(''), null);
  assert.equal(getOvertureTilesetUrl(undefined), null);
  assert.equal(getOvertureTilesetUrl('http://data.example.org/cerrillos.pmtiles'), null);
  assert.equal(getOvertureTilesetUrl('https://user:secret@data.example.org/cerrillos.pmtiles'), null);
  assert.equal(getOvertureTilesetUrl('https://data.example.org/cerrillos.geojson'), null);
  assert.equal(getOvertureTilesetUrl('not a url'), null);
});
