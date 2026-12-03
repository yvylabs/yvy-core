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
