import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const assetPath = new URL('../public/data/cerrillos-buildings.pmtiles', import.meta.url);
const maxStaticAssetBytes = 25 * 1024 * 1024;

test('regional PMTiles is present, valid and within the free static-hosting budget', () => {
  const stats = statSync(assetPath);
  assert.ok(stats.size > 0, 'PMTiles asset must not be empty');
  assert.ok(stats.size <= maxStaticAssetBytes, 'PMTiles asset must remain at or below 25 MiB');
  const magic = readFileSync(assetPath, { encoding: null, flag: 'r' }).subarray(0, 7).toString('ascii');
  assert.equal(magic, 'PMTiles', 'asset must have the PMTiles file signature');
});
