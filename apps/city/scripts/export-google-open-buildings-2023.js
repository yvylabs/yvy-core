// Yvy City · Cerrillos
// Exporta una ventana estática del dataset Google Open Buildings 2.5D Temporal.
// Ejecutar en https://code.earthengine.google.com/ con acceso habilitado.
// El resultado se procesa offline y se publica como asset estático: no hay
// llamadas a Earth Engine desde el visor.
//
// Fuente: GOOGLE/Research/open-buildings-temporal/v1
// Época disponible: 2016–2023. Se selecciona 2023, la última época publicada.
// Altura: estimación ML relativa al terreno; NO es altura catastral ni medida.
// Resolución efectiva declarada: ~4 m (los rásteres fuente se distribuyen a 0,5 m).

var roi = ee.Geometry.Rectangle(
  [-65.540123, -24.950190, -65.429825, -24.859612],
  'EPSG:4326',
  false
);

var collection = ee.ImageCollection('GOOGLE/Research/open-buildings-temporal/v1')
  .filterBounds(roi)
  .filterDate('2023-01-01', '2024-01-01');

print('Tiles Open Buildings Temporal 2023 en el área', collection.size());
print('Tiempos de inferencia', collection.aggregate_array('system:time_start'));

var image = collection.mosaic()
  .select([
    'building_height',
    'building_presence',
    'building_fractional_count'
  ])
  .clip(roi)
  .toFloat();

Map.centerObject(roi, 14);
Map.addLayer(image.select('building_presence'), {min: 0, max: 1}, 'Google · presencia 2023');
Map.addLayer(image.select('building_height'), {min: 0, max: 18, palette: ['#202a34', '#78938c', '#e5c98e']}, 'Google · altura estimada 2023', false);

// UTM 20S para conservar unidades métricas en la ventana de Cerrillos.
// 4 m coincide con la resolución espacial efectiva declarada por Google.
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
