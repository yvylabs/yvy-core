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

test('GHSL interface describes the integrated layer without stale status text', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /FRACCIÓN CONSTRUIDA POR CELDA · 2018/);
  assert.match(html, /resolución nativa 10 m · BUFRAC 0–100/);
  assert.match(html, /no identifica huellas, parcelas ni alturas individuales/i);
  assert.doesNotMatch(html, /todavía no descargado ni integrado/i);
});

test('GHSL map overlay uses the same documented study extent and starts hidden', async () => {
  const { readFileSync } = await import('node:fs');
  const config = JSON.parse(readFileSync(new URL('../data/ghsl/config.json', import.meta.url), 'utf8'));
  const manifest = JSON.parse(readFileSync(ghslManifestPath, 'utf8'));
  const mapSource = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

  assert.deepEqual(config.bbox_wgs84, manifest.study_bbox_wgs84);
  assert.equal(config.epoch, manifest.epoch);
  assert.equal(config.resolution_m, manifest.resolution_m);
  assert.equal(config.output_image, '/data/cerrillos-ghsl-built-2018.png');
  assert.ok(mapSource.includes("type: 'image'"));
  assert.ok(mapSource.includes('coordinates: [[ghslWest, ghslNorth]'));
  assert.ok(mapSource.includes("'raster-opacity': 0.68"));
  assert.ok(mapSource.includes("layout: { visibility: 'none' }"));
  assert.match(html, /id="ghsl-toggle"/);
  assert.match(html, /id="ghsl-legend"/);
});
