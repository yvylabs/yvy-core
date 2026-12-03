# Fuentes de datos

Registro de fuentes activas en Yvy City. Cada incorporación debe conservar procedencia, cobertura, fecha de observación o corte y condiciones de reutilización.

## Cartografía base

- **Proveedor de estilo y tiles:** OpenFreeMap, estilo Liberty.
- **Datos cartográficos:** OpenStreetMap contributors.
- **Uso en la aplicación:** calles, edificios, parques, agua y ferrocarril, según disponibilidad de cada tesela.
- **Licencia de los datos OSM:** Open Database License (ODbL).
- **Atribución visible:** © OpenStreetMap contributors · OpenFreeMap.
- **Límite:** la existencia de un objeto en OSM no acredita que sea un registro oficial municipal.

## Observaciones meteorológicas

- **Organismo:** Servicio Meteorológico Nacional (SMN), Argentina.
- **Endpoint:** `https://ws.smn.gob.ar/map_items/weather`.
- **Contenido:** observaciones actuales de estaciones meteorológicas oficiales, con coordenadas y variables como temperatura, humedad, presión, visibilidad y viento.
- **Licencia:** CC BY 2.5 Argentina para los datos abiertos del SMN.
- **Uso en la aplicación:** se selecciona la estación con coordenadas válidas más cercana al centro configurado del municipio. Se muestra el nombre de la estación y su distancia en kilómetros.
- **Límite:** la observación pertenece a la estación informada por el SMN. No se interpola ni se presenta como una medición puntual dentro del municipio. Si no hay una estación a menos de 100 km o la fuente no responde, el panel informa que el dato no está disponible.
- **Atribución visible:** SMN · observación de estación.
- **Documentación del endpoint:** https://smn.argentina.apidocs.ar/operations/get-smn-weather
- **Política de datos del SMN:** https://servicios.infoleg.gob.ar/infolegInternet/anexos/360000-364999/361173/disp25.pdf

## Fuentes pendientes de validación

No se conectan todavía datos de energía, cortes eléctricos, tránsito, vuelos, transporte público, sensores, catastro, obras ni normativa municipal de Cerrillos. La conexión de cada fuente requiere confirmar cobertura geográfica, frecuencia, licencia, estabilidad técnica y posibilidad de uso comercial.
