import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

const maxStaticAssetBytes = 25 * 1024 * 1024;
const buildingsPath = new URL('../public/data/cerrillos-buildings.pmtiles', import.meta.url);
const ghslImagePath = new URL('../public/data/cerrillos-ghsl-built-2018.png', import.meta.url);
const ghslManifestPath = new URL('../public/data/cerrillos-ghsl-built-2018.json', import.meta.url);

test('regional PMTiles is present, valid and within the free static-hosting budget', () => {
  const stats = statSync(buildingsPath);
  assert.ok(stats.size > 0, 'PMTiles asset must not be empty');
  assert.ok(stats.size <= maxStaticAssetBytes, 'PMTiles asset must remain at or below 25 MiB');
  const magic = readFileSync(buildingsPath).subarray(0, 7).toString('ascii');
  assert.equal(magic, 'PMTiles', 'asset must have the PMTiles file signature');
});

test('GHSL image and provenance manifest are consistent and static-hosting safe', () => {
  const image = readFileSync(ghslImagePath);
  const stats = statSync(ghslImagePath);
  const manifest = JSON.parse(readFileSync(ghslManifestPath, 'utf8'));
  assert.ok(stats.size > 0 && stats.size <= maxStaticAssetBytes, 'GHSL PNG must fit the 25 MiB static-asset budget');
  assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'GHSL asset must be a PNG');
  assert.equal(manifest.dataset, 'GHS-BUILT-S R2023A');
  assert.equal(manifest.epoch, 2018);
  assert.equal(manifest.resolution_m, 10);
  assert.equal(manifest.variable, 'BUFRAC');
  assert.equal(manifest.nodata, 255);
  assert.equal(manifest.source_crs, 'ESRI:54009');
  assert.equal(manifest.output_bytes, stats.size);
  assert.equal(manifest.output_sha256, createHash('sha256').update(image).digest('hex'));
  assert.ok(manifest.valid_pixels > 0);
  assert.ok(manifest.observed_value_min >= 0 && manifest.observed_value_max <= 100);
  assert.match(manifest.study_bbox_note, /not an official municipal or ejido boundary/i);
});
