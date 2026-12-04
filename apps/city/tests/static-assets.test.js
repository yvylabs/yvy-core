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


test('Overture PMTiles metadata aligns with the GHSL study extent and declares footprint-only fields', async () => {
  const { gunzipSync } = await import('node:zlib');
  const pmtiles = readFileSync(buildingsPath);
  const config = JSON.parse(readFileSync(new URL('../data/ghsl/config.json', import.meta.url), 'utf8'));

  assert.equal(pmtiles.subarray(0, 7).toString('ascii'), 'PMTiles');
  assert.equal(pmtiles[7], 3, 'PMTiles asset must use format version 3');
  const metadataOffset = Number(pmtiles.readBigUInt64LE(24));
  const metadataLength = Number(pmtiles.readBigUInt64LE(32));
  const metadata = JSON.parse(gunzipSync(pmtiles.subarray(metadataOffset, metadataOffset + metadataLength)).toString('utf8'));
  const bounds = [102, 106, 110, 114].map((offset) => pmtiles.readInt32LE(offset) / 1e7);

  assert.equal(pmtiles[100], 12, 'PMTiles minimum zoom must remain 12');
  assert.equal(pmtiles[101], 16, 'PMTiles maximum zoom must remain 16');
  assert.equal(metadata.format, 'pbf');
  assert.equal(metadata.vector_layers[0].id, 'building');
  assert.equal(metadata.tilestats.layers[0].count, 17596);
  assert.deepEqual(Object.keys(metadata.vector_layers[0].fields).sort(), ['has_parts', 'is_underground', 'sources', 'version']);
  for (let index = 0; index < 4; index += 1) {
    assert.ok(Math.abs(bounds[index] - config.bbox_wgs84[index]) < 0.001, 'Overture bounds must overlap the documented GHSL study extent');
  }
});


test('scene does not fabricate Overture building heights and starts without live-service calls', async () => {
  const mapSource = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8');
  const config = readFileSync(new URL('../src/config/municipality.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');

  assert.match(mapSource, /type: 'fill',[\s\S]*?source: 'yvy-overture-buildings'/);
  assert.match(mapSource, /id: OVERLAYS\.buildings\.ids\[3\]/);
  assert.match(mapSource, /google_height_m_2023/);
  assert.match(mapSource, /google_presence_p50_2023/);
  assert.match(mapSource, /BairesGrid-style generic urban massing/);
  assert.match(mapSource, /'fill-extrusion-height': 3\.2/);
  assert.match(mapSource, /GOOGLE_BUILDINGS_URL/);
  assert.match(mapSource, /yvy-google-open-buildings-3d/);
  assert.match(mapSource, /google_height_m_2023/);
  assert.match(mapSource, /Never invent a fallback/);
  assert.match(mapSource, /Footprint geometry only|footprint geometry only/i);
  assert.match(config, /zoom: 16\.15/);
  assert.match(config, /pitch: 66/);
  assert.match(config, /endpoint: null/);
  assert.doesNotMatch(main, /refreshWeather\(\);/);
  assert.match(css, /\.workspace\{height:100%;display:block\}/);
  assert.match(css, /\.sidebar\{display:none\}/);
});


test('Google V3 footprints and Temporal 2023 heights form the offline evidence pipeline', () => {
  const exportScript = readFileSync(new URL('../scripts/export-google-open-buildings-2023.js', import.meta.url), 'utf8');
  const sampler = readFileSync(new URL('../data/google_open_buildings/sample_heights.py', import.meta.url), 'utf8');
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

  assert.match(exportScript, /GOOGLE\/Research\/open-buildings\/v3\/polygons/);
  assert.match(exportScript, /Export\.table\.toDrive/);
  assert.match(exportScript, /GOOGLE\/Research\/open-buildings-temporal\/v1/);
  assert.match(exportScript, /filterDate\('2023-01-01', '2024-01-01'\)/);
  assert.match(exportScript, /scale: 4/);
  assert.match(exportScript, /EPSG:32720/);
  assert.match(sampler, /GOOGLE\/Research\/open-buildings\/v3\/polygons/);
  assert.match(sampler, /confidence/);
  assert.match(sampler, /google_height_m_2023/);
  assert.match(sampler, /presence-threshold.*default=0\.5/);
  assert.match(sampler, /minimum-valid-pixels.*default=1/);
  assert.match(sampler, /all_touched=True/);
  assert.match(sampler, /uncalibrated model score/);
  assert.match(readme, /Google Open Buildings V3/);
  assert.match(readme, /Google Open Buildings 2\.5D Temporal/);
  assert.match(readme, /Sin evidencia vertical suficiente:[\s\S]*sin extrusión artificial/);
});


test('Overture footprints receive explicit generic massing pending local height evidence', () => {
  const mapSource = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8');
  assert.match(mapSource, /BairesGrid-style generic urban massing/);
  assert.match(mapSource, /'fill-extrusion-height': 3\.2/);
  assert.match(mapSource, /never a measured height/);
});
