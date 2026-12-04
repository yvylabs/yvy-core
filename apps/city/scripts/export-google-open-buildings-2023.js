// Yvy City · Cerrillos
// Exporta dos fuentes Google para procesamiento offline: huellas V3 y alturas
// 2.5D Temporal 2023. El visor no consulta Earth Engine en runtime.
//
// Huellas: GOOGLE/Research/open-buildings/v3/polygons (geometría + confidence).
// Altura: GOOGLE/Research/open-buildings-temporal/v1 (ráster anual).
// V3 no contiene alturas. Temporal no sustituye la geometría individual.
// Ejecutar en https://code.earthengine.google.com/ con acceso habilitado.

var roi = ee.Geometry.Rectangle(
  [-65.540123, -24.950190, -65.429825, -24.859612],
  'EPSG:4326',
  false
);

// 1) Huellas individuales Google Open Buildings V3.
// No aplicar un umbral global arbitrario: conservar confidence original para
// QA local y selección posterior. El umbral recomendado depende de celda S2.
var footprints = ee.FeatureCollection('GOOGLE/Research/open-buildings/v3/polygons')
  .filterBounds(roi);

print('Huellas Google V3 en Cerrillos (antes de QA)', footprints.size());
print('Muestra de atributos V3', footprints.limit(5));

Export.table.toDrive({
  collection: footprints,
  description: 'Yvy_Cerrillos_Google_Open_Buildings_V3',
  folder: 'YvyCity',
  fileNamePrefix: 'cerrillos-google-open-buildings-v3',
  fileFormat: 'GeoJSON',
  selectors: ['confidence', 'area_in_meters', 'full_plus_code']
});

// 2) Estimaciones verticales temporales. Se selecciona 2023, última época
// publicada en la colección. Altura relativa al terreno y estimada por ML.
var temporal = ee.ImageCollection('GOOGLE/Research/open-buildings-temporal/v1')
  .filterBounds(roi)
  .filterDate('2023-01-01', '2024-01-01');

print('Tiles Open Buildings Temporal 2023', temporal.size());
print('Tiempos de inferencia', temporal.aggregate_array('system:time_start'));

var image = temporal.mosaic()
  .select(['building_height', 'building_presence', 'building_fractional_count'])
  .clip(roi)
  .toFloat();

Map.centerObject(roi, 14);
Map.addLayer(image.select('building_presence'), {min: 0, max: 1}, 'Google · presencia 2023');
Map.addLayer(image.select('building_height'), {min: 0, max: 18, palette: ['#202a34', '#78938c', '#e5c98e']}, 'Google · altura estimada 2023', false);

Export.image.toDrive({
  image: image,
  description: 'Yvy_Cerrillos_Google_Open_Buildings_2023',
  folder: 'YvyCity',
  fileNamePrefix: 'cerrillos-google-open-buildings-2023',
  region: roi,
  crs: 'EPSG:32720',
  scale: 4,
  maxPixels: 1e9,
  fileFormat: 'GeoTIFF',
  formatOptions: {cloudOptimized: true}
});
