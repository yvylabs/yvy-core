# Yvy City — Cerrillos

Aplicación municipal 3D autónoma, con runtime, dependencias, lockfile, pruebas y build independientes de Yvy Core. La primera instancia cubre San José de los Cerrillos, Salta.

## Requisitos y comandos

Node.js 22.12 o superior. Desde este directorio:

```bash
npm ci
npm run dev
npm test
npm run build
npm run preview
```

## Arquitectura

- `src/config/municipality.js`: configuración de la instancia municipal.
- `src/map.js`: motor MapLibre, capas y selección contextual.
- `src/data/`: adaptadores de fuentes externas y clasificación de evidencia.
- `data/overture/`: validación y preparación del overlay Overture.
- `scripts/export-google-open-buildings-2023.js`: exportación puntual desde Earth Engine de huellas Google V3 (GeoJSON) y del ráster Google Temporal 2023.
- `data/google_open_buildings/sample_heights.py`: muestreo offline de alturas estimadas sobre huellas individuales Google V3.
- `docs/FUENTES.md`: procedencia, licencia, cobertura y limitaciones.
- `docs/REFERENCIA_BAIRESGRID.md`: matriz funcional y plan de implementación.
- `docs/DECISIONES_DE_PRODUCTO.md`: decisiones, prioridades y criterios de aceptación.

## Estrategia de datos y hosting

**Objetivo operativo: mantener el producto en servicios gratuitos y reducir dependencias.** No se usa R2, Worker, base de datos, servidor de tiles ni backend propio para servir edificios.

- El PMTiles regional de Overture se genera en GitHub Actions y se copia a `apps/city/public/data/cerrillos-buildings.pmtiles`.
- La capa GHSL 2018 se recorta del tile oficial JRC y se publica como PNG RGBA estático (`cerrillos-ghsl-built-2018.png`) con manifiesto de procedencia; no se conserva el GeoTIFF global.
- El archivo se sirve como asset estático desde el mismo origen de Yvy City: `/data/cerrillos-buildings.pmtiles`.
- El cliente PMTiles realiza lecturas parciales HTTP Range. Al ser same-origin no requiere CORS.
- El workflow rechaza el archivo si supera 25 MiB, para mantener compatibilidad con el límite por asset del hosting estático gratuito.
- El artefacto ZIP de Actions queda como respaldo temporal de CI, no como URL de producción.
- La aplicación se compila de manera independiente con Vite. El directorio de publicación es `dist/`.

La publicación del sitio debe usar hosting estático gratuito. Si se reutiliza Cloudflare Pages, alcanza con un build estático del directorio `apps/city`; no se configura R2, Worker, D1 ni bindings adicionales. No se ejecutan operaciones de despliegue desde este repositorio.

## Estado de datos

- Base cartográfica OpenFreeMap/OpenStreetMap, centrada en la cabecera urbana de Cerrillos.
- Overture produjo 18.047 huellas; el overlay complementario conserva 17.596 fuentes no OSM y excluye 451 registros OSM.
- Overture aporta huellas individuales; el recorte regional actual no contiene alturas utilizables ni `building_part`.
- Google Open Buildings V3 aporta geometrías individuales y confianza de detección; no incluye alturas. Google Open Buildings 2.5D Temporal aporta alturas estimadas en ráster para 2023; el muestreador las asocia a las huellas V3 mediante mediana de píxeles intersectantes con presencia >= 0,5. Esa presencia no es una probabilidad calibrada.
- La unión Google V3 + Google Temporal se prepara offline. Overture queda como fuente complementaria de contraste y no como geometría primaria. El navegador solo consume archivos estáticos; no consulta Earth Engine ni Google Cloud en tiempo de ejecución.
- Parcelas urbanas: consulta dinámica al servicio provincial de Salta; condiciones de reutilización comercial pendientes.
- Infraestructura eléctrica OSM: consulta optativa vía Overpass; no es telemetría operativa.
- Meteorología: observación de la estación SMN más cercana, con distancia explícita.
- No incluye telemetría de cortes eléctricos, tránsito ni vuelos.

## Pipeline Google de huellas + alturas

Después de ejecutar `scripts/export-google-open-buildings-2023.js` en Earth Engine y descargar los dos GeoJSON/GeoTIFF exportados:

```bash
python data/google_open_buildings/sample_heights.py \
  --buildings /ruta/cerrillos-google-open-buildings-v3.geojson \
  --raster /ruta/cerrillos-google-open-buildings-2023.tif \
  --output build/cerrillos-google-open-buildings-enriched.geojson

python data/google_open_buildings/build_pmtiles.py \
  --input build/cerrillos-google-open-buildings-enriched.geojson \
  --output public/data/cerrillos-google-buildings.pmtiles \
  --manifest public/data/cerrillos-google-buildings.json
```

El segundo paso valida las huellas y alturas, conserva confidence y procedencia, y genera PMTiles v3 con atributos verticales opcionales.
Para que el visor use las alturas individuales exportadas, copiar el PMTiles a `public/data/cerrillos-google-buildings.pmtiles` y definir `VITE_GOOGLE_BUILDINGS_URL=/data/cerrillos-google-buildings.pmtiles` en el entorno de build. La capa sólo extruye huellas con `google_height_m_2023` válido; las demás no reciben altura inventada. Sin esa variable, el visor conserva el modo Overture actual.
 Las huellas sin soporte de altura permanecen con altura nula: el proceso no les asigna pisos ni metros ficticios. El manifiesto registra conteos, método, tamaño y SHA-256. Requiere Tippecanoe instalado. Antes de publicar o redistribuir el asset, verificar las condiciones de licencia aplicables a ambas colecciones de Google.

## Reglas de evidencia

No convertir datos regionales en indicadores municipales, no inferir cero ante falta de cobertura y no representar datos simulados como telemetría. Cada capa debe declarar fuente, fecha/época, escala/resolución, cobertura, licencia y tipo de evidencia.

La volumetría vertical se clasifica así:
- `height` positivo o `render_height` de OSM: altura declarada por la fuente cartográfica; su calidad depende del mapeo.
- `building:levels × 3,2 m`: estimación por niveles, no medición.
- `google_height_m_2023`: mediana estimada por Google dentro de la huella, condicionada por presencia >= 0,5 y al menos un píxel intersectante válido (muestreo all-touched para no descartar huellas menores que un píxel); se etiqueta como estimación de modelo, época 2023.
- Sin evidencia vertical suficiente: se conserva la huella en planta, sin extrusión artificial.

Google V3 es la geometría primaria propuesta. La confianza original se conserva sin imponer un umbral global: debe evaluarse localmente, idealmente con umbrales por celda S2. El pipeline no debe sustituir huellas Google por Overture. Overture queda como contraste complementario y requiere deduplicación espacial.

## Actualización del dataset

El workflow `.github/workflows/city-buildings.yml` descarga la publicación regional de Overture, valida geometrías, identificadores y procedencia, prepara el overlay no OSM y genera PMTiles. Si el archivo cambia, actualiza el asset estático en el branch de trabajo. El job de City ejecuta tests y build sobre ese cambio.

No incorporar GeoJSON crudo ni extractos regionales sin procesar al repositorio. Mantener el PMTiles compacto, regional, trazable y por debajo del límite de tamaño.
