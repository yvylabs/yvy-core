# Fuentes de datos

Registro de fuentes activas en Yvy City. Cada incorporación debe conservar procedencia, cobertura, fecha de observación o corte y condiciones de reutilización.

## Cartografía base

- **Proveedor de estilo y tiles:** OpenFreeMap, estilo Liberty.
- **Datos cartográficos:** OpenStreetMap contributors.
- **Uso en la aplicación:** calles, edificios, parques, agua y ferrocarril, según disponibilidad de cada tesela.
- **Licencia de los datos OSM:** Open Database License (ODbL).
- **Atribución visible:** © OpenStreetMap contributors · OpenFreeMap.
- **Límite:** la existencia de un objeto en OSM no acredita que sea un registro oficial municipal.

## Volumetría de edificios — OpenFreeMap / OpenMapTiles

- **Fuente:** teselas vectoriales de OpenFreeMap, esquema de edificios OpenMapTiles y geometrías OSM.
- **Atributos:** `render_height` y `render_min_height`; OpenMapTiles los describe como alturas aproximadas derivadas de etiquetas de altura y/o cantidad de niveles. No son mediciones topográficas ni certificados catastrales.
- **Representación con altura disponible:** se reutiliza la extrusión 3D del estilo Liberty, sin duplicar esa capa.
- **Cobertura volumétrica complementaria:** para huellas de edificio sin `render_height`, se incorpora una extrusión diferenciada. Si existe `building:levels` o `levels`, se estima 3,2 m por nivel; si no existe ningún dato de niveles, se usa 3,2 m como volumen ilustrativo de una planta. Se limita la altura modelada a 60 m para evitar geometrías aberrantes.
- **Separación visual y semántica:** los volúmenes estimados tienen color y opacidad distintos de los que traen altura cartográfica. La capa excluye `hide_3d`; el control de volumetría conmuta ambas capas.
- **Límite:** la altura por niveles y el fallback de 3,2 m son hipótesis de representación, no alturas observadas. La cobertura de huellas depende del mapeo OSM; una ausencia de geometría no demuestra ausencia de edificio.
- **Referencia de esquema:** https://openmaptiles.org/docs/schema/#building
- **Estado:** capa disponible según datos y atributos de las teselas; no equivale a un relevamiento municipal de alturas.

## Huellas edilicias principales — Google Open Buildings V3

- **Producto:** `GOOGLE/Research/open-buildings/v3/polygons`, Google Research Open Buildings V3.
- **Geometría:** polígonos individuales detectados sobre imágenes satelitales de alta resolución (50 cm); cada registro incluye área, centroide/Plus Code y `confidence`. No incluye altura, pisos, uso ni dirección.
- **Cobertura:** América Latina y el Caribe, además de otras regiones del Sur Global. La cobertura debe comprobarse en el AOI de Cerrillos y no inferirse sólo por la cobertura continental.
- **Época:** inferencia publicada en mayo de 2023; no equivale a una actualización anual ni garantiza que cada edificio siga existiendo hoy.
- **Filtro de calidad:** conservar el valor original de confianza y evaluar umbrales locales. Google recomienda utilizar umbrales por celda S2 para aproximar precisión objetivo; no interpretar `confidence` como probabilidad calibrada.
- **Licencia:** CC BY 4.0; atribuir Google Open Buildings. La ficha de Earth Engine publica el dataset bajo CC-BY-4.0.
- **Uso en Yvy City:** fuente primaria propuesta para las huellas individuales de Cerrillos. Se complementa con Google Open Buildings 2.5D Temporal para estimaciones verticales y con GHSL para tejido agregado por manzana. No fusionar geometrías coincidentes sin deduplicación espacial.
- **Referencias:** https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings_v3_polygons ; https://sites.research.google/gr/open-buildings/.
- **Estado:** fuente identificada, pendiente de extracción del AOI y control visual/local. No está integrada en el visor.

## Altura estimada por píxel — Google Open Buildings 2.5D Temporal

- **Producto:** `GOOGLE/Research/open-buildings-temporal/v1`, colección anual 2016–2023.
- **Bandas:** `building_height` (m sobre el terreno, estimación del modelo), `building_presence` (confianza de presencia no calibrada) y `building_fractional_count`.
- **Resolución:** efectiva aproximada de 4 m; los rásteres se distribuyen a 0,5 m, lo que no significa que la precisión efectiva sea 0,5 m.
- **Uso en Yvy City:** estimar altura por huella Google V3 mediante muestreo zonal robusto, conservar cantidad de píxeles válidos y estadísticos de presencia/altura. No utilizar valores con soporte insuficiente. Mostrar la altura como estimación, nunca como medición.
- **Limitación de validación:** el MAE de 1,5 m publicado por Google fue evaluado en Norteamérica, Europa y Japón; no debe trasladarse como precisión demostrada para Cerrillos.
- **Licencia:** CC BY 4.0 y ODbL 1.0 según el catálogo de Earth Engine; mantener atribución y revisar obligaciones antes de redistribuir derivados.
- **Referencias:** https://sites.research.google/gr/open-buildings/temporal ; https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1.
- **Estado:** script de exportación temporal 2023 y muestreador experimental ya presentes; actualmente el muestreador recibe huellas Overture no-OSM. Debe migrarse a polígonos Google V3 antes de considerar completa la integración.
## Cobertura edilicia ampliada — Overture Maps Foundation (fuente complementaria y contraste)

- **Producto:** Overture Maps Buildings, tipos `building` y `building_part`.
- **Cobertura:** global; combina OSM (prioridad de conflación), Esri Community Maps, Microsoft Global ML Building Footprints, Google Open Buildings y otras fuentes compatibles.
- **Geometría:** huella exterior del edificio; las partes permiten representar volúmenes diferenciados cuando existen.
- **Atributos 3D disponibles en el esquema:** `height`, `num_floors`, `min_height`, `min_floor`, `roof_shape`, `roof_height`, `facade_material`, `roof_material`, `has_parts`. Son opcionales; no se debe asumir que cada huella tiene altura ni partes.
- **Licencia:** ODbL para el tema Buildings. Overture declara que verifica compatibilidad de las fuentes incorporadas.
- **Actualización:** publicaciones mensuales. La extracción automatizada resuelve el último release y lo registra en el manifiesto.
- **Calidad:** Overture advierte que las huellas derivadas de ML pueden tener menor precisión, especialmente en el Sur Global. La conflación prioriza OSM y excluye ciertas geometrías inválidas, pero no sustituye la validación local.
- **Pipeline:** `.github/workflows/city-buildings.yml` extrae `building` y `building_part` para el bbox técnico WGS84 `[-65.54, -24.95, -65.43, -24.86]`; valida geometrías, IDs, atributos verticales y relaciones padre; excluye fuentes OSM y genera PMTiles regionales. Si el PMTiles cambia, el workflow lo versiona en `apps/city/public/data/cerrillos-buildings.pmtiles` para que el build estático lo sirva desde el mismo origen. No usa R2, Worker ni CORS.
- **Regla 3D:** priorizar `height` y `min_height`; después `num_floors` con coeficiente explícito y etiquetado como estimación; usar `building_part` cuando existan partes. Sin evidencia vertical, mantener masa ilustrativa diferenciada.
- **Fuentes oficiales:** https://docs.overturemaps.org/guides/buildings/ ; https://docs.overturemaps.org/schema/reference/buildings/building/ ; https://docs.overturemaps.org/schema/reference/buildings/building-part/
- **Resultado validado (release `2026-11-18.0`):** 18.047 huellas `building`, 18.047 IDs únicos; fuentes: Google Open Buildings 12.709, Microsoft ML Buildings 4.887 y OSM 451. `height` ausente en las 18.047 huellas; `num_floors` aparece en una sola. Cero `building_part`. El overlay retuvo 17.596 huellas no OSM y excluyó 451 OSM.
- **Artefacto de referencia:** PMTiles v3, 2.112.447 bytes, SHA-256 `f226f0aa924ab7086d3a37aa668ba8a6613a7023db9341470552847f2cd688d1`; ejecución [#47218851340](https://github.com/yvylabs/yvy-core/actions/runs/47218851340). Es un artefacto histórico de CI; cada actualización posterior queda versionada por el workflow en el repositorio.
- **Estado:** extracción y teselado completados. El cliente carga por defecto `/data/cerrillos-buildings.pmtiles` si el archivo está presente. La integración debe validarse visualmente en el hosting estático y verificar respuestas HTTP Range. No se deben inventar alturas ni dibujar partes inexistentes. El bbox es técnico y no representa un límite municipal oficial.

## Infraestructura eléctrica cartografiada — OpenStreetMap

- **Consulta:** Overpass API, endpoint `https://ovp.dresel.systems/api-sa/interpreter`.
- **Elementos:** líneas eléctricas, cables, subestaciones, centrales, generadores, torres y postes que estén mapeados en OpenStreetMap.
- **Uso:** consulta dinámica bajo demanda por extensión visible del mapa a partir de zoom 12; el usuario debe activar la capa. Las respuestas se cachean en memoria del navegador (8 extensiones recientes) y cada consulta tiene timeout de 25 s.
- **Atribución/licencia:** © OpenStreetMap contributors; datos bajo ODbL.
- **Límite:** la cobertura depende de la edición colaborativa de OSM. Un elemento ausente no significa que la infraestructura no exista. Los atributos no prueban estado operativo, tensión, titularidad ni capacidad si no están expresamente informados.
- **Estado:** conexión implementada y desactivada por defecto. El endpoint regional sudamericano publica datos derivados de actualizaciones diarias; requiere validación funcional y de carga en navegador.
- **Límite operativo:** las instancias públicas son infraestructura comunitaria compartida, no un servicio con SLA. La política de Overpass recomienda limitar consultas y cachear. En esta etapa la capa queda desactivada por defecto y sólo consulta a demanda del usuario; no se presenta como servicio operativo ni se promete disponibilidad. Para mantener el producto gratuito, no se agrega backend ni proveedor pago: si el uso público excede los límites razonables, se pausa la capa hasta disponer de una fuente abierta estática o un acuerdo de datos.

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

## Límites municipales y ejido urbano — Dirección General de Inmuebles / Municipio de Cerrillos

- **Capa administrativa:** IDE provincial, servicio ArcGIS FeatureServer `IDE/Límites_Municipales/FeatureServer/0`, capa poligonal `Limites Municipales`.
- **Atributos publicados:** `NOMBRE`, `LEY`, `DEPARTAMENTO`, además de fechas y usuarios de edición.
- **Sistema de referencia nativo declarado:** WKID 22173 (unidades métricas); cualquier transformación a EPSG:4326 debe validarse contra puntos de control antes de usar la geometría para recortes.
- **Metadatos de licencia:** el recurso `ItemInfo` deja vacío `licenseInfo` y también `accessInformation`; no se encontró una licencia de reutilización explícita.
- **Referencia REST:** https://sigsa.inmuebles.gov.ar/server/rest/services/IDE/L%C3%ADmites_Municipales/FeatureServer/0
- **Uso potencial:** delimitar el municipio como jurisdicción administrativa y evitar confundirlo con el departamento Cerrillos.
- **Estado:** fuente institucional identificada; aún no integrada. Falta probar consulta filtrada por `NOMBRE`, validar geometría/CRS, fecha de actualización y obtener condiciones escritas de reutilización comercial. La existencia del endpoint no implica licencia abierta.
- **Ejido urbano:** la Ordenanza 379/2016 (Sanción 022/2016, promulgada por Resolución 459/2016) establece en su artículo 5 los límites del ejido y remite al plano del Anexo I / Gráfico I. El documento digitalizado incluye el mapa parcelario del anexo y describe los límites cardinales; también define categorías urbana, suburbana, rural y mixta y zonificación. Esto es evidencia normativa primaria para el ámbito del ejido, pero el PDF no aporta una geometría vectorial ni coordenadas descargables.
- **Consecuencia técnica:** el mapa del Anexo I puede servir como documento de control para georreferenciar una digitalización futura, nunca como geometría oficial de precisión sin control topológico, puntos de control, validación contra DGI y aceptación municipal. No se digitaliza ni se publica un polígono derivado sólo de la descripción textual.
- **Referencias normativas/documentales:** https://www.colarqsalta.org.ar/public/descargas/normativas/edilicias/ORD%20379_Plan%20de%20Desarrollo%20Urbano%20Ambiental.pdf (arts. 2–7, Anexo I y resolución promulgatoria); https://www.mininterior.gov.ar/planificacion/pdf/planes-loc/SALTA/Plan-de-desarrollo-Urbano-Ambiental-de-Cerrillos-Volumen-II.pdf; https://www.mininterior.gov.ar/planificacion/pdf/planes-loc/SALTA/Plan-de-desarrollo-Urbano-Ambiental-de-Cerrillos-Volumen-III.pdf
- **Regla de producto:** municipio, ejido urbano, localidad censal y departamento son geometrías/unidades distintas. No sustituir una por otra ni derivar el polígono urbano desde el límite departamental.

## Fuentes pendientes de validación

Siguen pendientes datos de energía y cortes eléctricos locales, tránsito, vuelos, transporte público, sensores, obras y normativa municipal de Cerrillos. La capa catastral provincial ya tiene una consulta dinámica implementada, pero su validación funcional y sus condiciones de reutilización comercial siguen pendientes. La conexión de cada fuente requiere confirmar cobertura geográfica, frecuencia, licencia, estabilidad técnica y posibilidad de uso comercial.

## Fuentes candidatas para la siguiente iteración

### Superficie construida y características morfológicas — GHSL / JRC

- **Producto prioritario:** `GHS_BUILT_S_E2018_GLOBE_R2023A_54009_10_V1_0`, GHS-BUILT-S R2023A, época 2018, resolución 10 m, variable BUFRAC (Byte, rango 0–100; NoData 255). La versión de 10 m es sólo E2018; la serie multitemporal se distribuye en resoluciones más gruesas (100 m/1 km, según producto).
- **Complemento:** GHS-BUILT-C R2023A, época 2018, resolución 10 m. `FUN`: 0 no construido, 1 residencial, 2 no residencial (NoData 255). `MSZ`: clases morfológicas 1–25 (NoData 255).
- **CRS de distribución 10 m:** World Mollweide (ESRI:54009).
- **Uso posible:** caracterizar continuidad y distribución del tejido construido, sin confundir celdas raster con huellas de edificios o parcelas.
- **Licencia:** datos abiertos del JRC; reutilización autorizada con reconocimiento de la fuente.
- **Identificadores y cita:** GHS-BUILT-S DOI `10.2905/9F06F36F-4B11-47EC-ABB0-4F8B7B1D72EA`; GHS-BUILT-C DOI `10.2905/85005901-3A49-48DD-9D19-6261354F56FE`. Referencias: https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php ; https://human-settlement.emergency.copernicus.eu/downloadWizard.php ; https://publications.jrc.ec.europa.eu/repository/bitstream/JRC133256/JRC133256_01.pdf
- **Distribución:** JRC publica GeoTIFF comprimidos por tiles. El pipeline de Cerrillos usa el tile E2018 10 m `R13_C12` desde el directorio oficial de tiles. El workflow valida CRS, tipo Byte, NoData, rango, intersección y existencia de píxeles construidos antes de generar el recorte. No descarga el mosaico global de 30 GB.
- **Estado:** integrado mediante GitHub Actions. La imagen RGBA resultante mide 1.100 × 1.000 píxeles y 341.716 bytes; el manifiesto registra 1.100.000 píxeles válidos y rango observado 0–100. El asset está en `apps/city/public/data/cerrillos-ghsl-built-2018.png` y se sirve desde el mismo origen. El bbox técnico `[-65.54, -24.95, -65.43, -24.86]` no es municipio ni ejido oficial. La capa está apagada por defecto, se activa manualmente y no interviene en la extrusión edilicia. Pipeline y build automatizado aprobados; pendiente control visual en navegador.

### Clases morfológicas y volumetría agregada — GHSL-BUILT-C / JRC

- **Producto:** GHS-BUILT-C R2023A, época 2018, resolución 10 m, junto con GHS-BUILT-S BUFRAC 10 m.
- **Variable de representación:** `MSZ` (Morphological Settlement Zone), clases 1–25. Las clases 11–15 representan tejido construido residencial por bandas de altura (≤3 m, 3–6 m, 6–15 m, 15–30 m, >30 m); las clases 21–25 representan las mismas bandas para tejido no residencial.
- **Origen de la altura:** GHSL-BUILT-H estima altura media del entorno construido a 100 m. En GHS-BUILT-C, esa información se espacializa a 10 m mediante componentes conectados de los marcadores de superficie construida (BUMARKERS). Por tanto, la clase de 10 m no equivale a una medición independiente de cada edificio.
- **Uso en Yvy City:** producir masas 3D agregadas por manzana. Las manzanas se derivan de la red vial OSM; para cada polígono se calcula la altura media ponderada por superficie construida a partir de GHS-BUILT-H (ANBH/AGBH, 100 m) y GHS-BUILT-S (BUFRAC, 10 m). GHS-BUILT-C MSZ (10 m) aporta clases morfológicas/bandas de altura complementarias. OSM conserva edificios singulares individualizados cuando su geometría y atributos justifican esa representación. La masa GHSL debe excluir o recortar los volúmenes individuales para no duplicarlos.
- **Límite:** GHS-BUILT-H tiene resolución nativa de 100 m; GHS-BUILT-S y GHS-BUILT-C tienen 10 m. El cruce por manzana es una agregación derivada, no un atributo nativo GHSL ni una altura catastral. La resolución efectiva, época 2018 y origen modelado de la altura deben permanecer visibles en la ficha de fuente. La geometría de manzana derivada de OSM tampoco equivale a manzana catastral oficial.
- **Licencia:** GHSL/JRC, reutilización con atribución conforme a CC BY 4.0.
- **Referencias:** GHS-BUILT-C R2023A y Data Package 2023, DOI del producto GHS-BUILT-H `10.2905/85005901-3A49-48DD-9D19-6261354F56FE`; metodología y clases MSZ en https://human-settlement.emergency.copernicus.eu/documents/GHSL_Data_Package_2023.pdf.
- **Estado en Yvy City:** producto identificado; no está descargado ni integrado. El PNG BUFRAC existente es sólo superficie/fracción construida y no sustituye las clases de altura de GHS-BUILT-C.
### Altura y superficie construida — GHSL / JRC

- **Producto:** GHS-BUILT-H R2023A.
- **Época:** 2018.
- **Resolución disponible consultada:** 100 m.
- **Variable:** altura media del entorno construido por celda.
- **Uso posible:** caracterización de tejido urbano y estimación agregada por manzana o zona, con metodología explícita.
- **Límite:** no es altura individual de cada edificio y no debe convertirse directamente en extrusiones por parcela. Su resolución es demasiado gruesa para atribuir una altura precisa a cada construcción.
- **Licencia/uso:** reutilización autorizada con reconocimiento de la fuente, conforme a las condiciones de reutilización de la Comisión Europea.
- **Referencia:** https://human-settlement.emergency.copernicus.eu/download.php?ds=builtH
- **Cita del producto:** Pesaresi, M.; Politis, P. (2023), GHS-BUILT-H R2023A, European Commission, Joint Research Centre. DOI: 10.2905/85005901-3A49-48DD-9D19-6261354F56FE.
- **Estado:** no integrado todavía. Requiere descargar el recorte que cubre Cerrillos, inspeccionar NoData/valores y documentar el método de agregación antes de visualizarlo.

### Catastro provincial — Dirección General de Inmuebles de Salta

- **Servicio:** Mapa Catastral de Salta (ArcGIS MapServer).
- **Capa identificada:** `Parcelas Urbanas`, layer ID 2.
- **Campos visibles en metadatos:** departamento, catastro, localidad, sección, manzana, parcela, finca y número de puerta, entre otros.
- **Capacidades declaradas:** consulta y formatos JSON, GeoJSON y PBF.
- **Servicio:** https://sigsa.inmuebles.gov.ar/server/rest/services/Servicio_GIS/Mapa_Catastral_Salta/MapServer
- **Metadatos de la capa urbana:** https://sigsa.inmuebles.gov.ar/server/rest/services/Servicio_GIS/Mapa_Catastral_Salta/MapServer/2?f=pjson
- **Estado:** candidato prioritario para incorporar límites parcelarios oficiales, pero todavía no se verificó una extracción acotada a Cerrillos ni se identificó una licencia explícita de reutilización comercial. No se publica ni redistribuye hasta resolver ambas condiciones.

### Geoportal provincial IDESA

- **Servicio:** GeoServer provincial con servicios WMS/WFS y catálogo de capas.
- **URL:** https://geoportal.salta.gob.ar/geoserver/
- **Estado:** fuente institucional candidata. Las capas específicas para Cerrillos, sus metadatos y condiciones de reutilización deben validarse antes de integrarlas.

### Fuente de contraste de huellas — Microsoft South America Building Footprints

- **Cobertura publicada para Argentina:** 3.427.787 huellas, GeoJSONL comprimido (~323 MB), EPSG:4326.
- **Antigüedad de imagen:** Maxar 2020–2021.
- **Licencia:** ODbL.
- **Calidad publicada por Microsoft:** en su conjunto de evaluación, precisión 96,0 % y recall 68,7 %; no son métricas específicas de Cerrillos. Microsoft advierte variación local y recomienda inspección antes de usar/importar.
- **Uso propuesto:** fuente de contraste/QA para detectar vacíos o diferencias en la cobertura Overture/OSM; no duplicar huellas coincidentes ni asumir alturas 3D, porque el producto publica polígonos de huella.
- **Referencia:** https://github.com/microsoft/SouthAmericaBuildingFootprints
- **Estado:** no descargado ni integrado.

## Catastro urbano provincial — capa dinámica

- **Organismo:** Dirección General de Inmuebles, Gobierno de Salta.
- **Servicio:** `Servicio_GIS/Mapa_Catastral_Salta/MapServer/2` — capa `Parcelas Urbanas`.
- **Consulta:** ArcGIS REST Query, geometría de la extensión visible del mapa, salida GeoJSON en EPSG:4326.
- **Filtro:** `TIPO = 0` (Urbano).
- **Atributos usados:** identificador de catastro, localidad, sección, manzana, parcela, finca y fecha de modificación, cuando estén disponibles.
- **Uso en Yvy City:** consulta bajo demanda a medida que se navega; no se descargan ni almacenan copias permanentes del catastro.
- **Atribución:** Dirección General de Inmuebles · Gobierno de la Provincia de Salta.
- **Límite jurídico:** los metadatos técnicos del servicio no especifican una licencia abierta ni una autorización expresa de redistribución comercial. La capa se mantiene como consulta de referencia y no se empaqueta ni redistribuye. Antes de ofrecerla como componente comercial estable, corresponde obtener confirmación escrita del organismo.
- **Límite geográfico:** el servicio devuelve parcelas urbanas que intersectan la extensión visible. Se identificó una capa institucional separada de límites municipales, pero aún no se validó su geometría para Cerrillos ni el polígono legal del ejido urbano. No debe interpretarse como cobertura catastral completa del municipio.
- **Estado:** conexión implementada; validación de disponibilidad, CORS y comportamiento real en navegador pendiente.

## Cartografía censal de localidades — INDEC (candidata)

- **Capa:** Localidades censales, INDEC / GeoNode.
- **Geometría:** delimitación estadística basada en continuidad física de edificaciones y red de circulación.
- **Atributos:** localidad (`nam`), departamento (`dpto`), jurisdicción (`jur`) y códigos geográficos.
- **Uso potencial:** contraste de la extensión urbana de la localidad censal Cerrillos; no equivale automáticamente al ejido municipal ni a la jurisdicción catastral.
- **Fuente y atribución:** Instituto Nacional de Estadística y Censos (2022), Cartografía y códigos geográficos del Sistema Estadístico Nacional; se debe incluir la fuente original.
- **Límite:** la ficha de metadatos indica licencia no especificada y advierte que la cartografía censal fue elaborada con fines estadísticos. No se incorpora al producto ni se redistribuye hasta aclarar condiciones de uso.
- **Estado:** candidata para contraste territorial, no integrada.
- **Referencia:** https://geonode.indec.gob.ar/layers/geonode_data:geonode:localidades_censales
