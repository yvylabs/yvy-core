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
- **Representación:** la aplicación reutiliza la capa de extrusión 3D que ya trae el estilo Liberty cuando está presente. Sólo crea una capa propia como alternativa y excluye objetos marcados `hide_3d`, evitando duplicar edificios.
- **Límite:** la cobertura y precisión dependen del mapeo OSM y del proceso de vectorización. La ausencia de extrusión no implica ausencia de edificio.
- **Referencia de esquema:** https://openmaptiles.org/docs/schema/#building
- **Estado:** capa disponible según datos y atributos de las teselas; no equivale a un relevamiento municipal de alturas.

## Infraestructura eléctrica cartografiada — OpenStreetMap

- **Consulta:** Overpass API, endpoint `https://ovp.dresel.systems/api-sa/interpreter`.
- **Elementos:** líneas eléctricas, cables, subestaciones, centrales, generadores, torres y postes que estén mapeados en OpenStreetMap.
- **Uso:** consulta dinámica bajo demanda por extensión visible del mapa a partir de zoom 12; el usuario debe activar la capa. Las respuestas se cachean en memoria del navegador (8 extensiones recientes) y cada consulta tiene timeout de 25 s.
- **Atribución/licencia:** © OpenStreetMap contributors; datos bajo ODbL.
- **Límite:** la cobertura depende de la edición colaborativa de OSM. Un elemento ausente no significa que la infraestructura no exista. Los atributos no prueban estado operativo, tensión, titularidad ni capacidad si no están expresamente informados.
- **Estado:** conexión implementada y desactivada por defecto. El endpoint regional sudamericano publica datos derivados de actualizaciones diarias; requiere validación funcional y de carga en navegador.
- **Límite operativo:** las instancias públicas son infraestructura comunitaria compartida, no un servicio con SLA. La política de Overpass recomienda limitar consultas, cachear y usar servicio propio o pago para uso comercial sostenido. El cliente web es una etapa de prototipo; antes de producción, migrar las consultas a un backend Yvy con caché compartida, rate limit y proveedor/instancia contratada o autohospedada.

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
- **Ejido urbano:** el Plan de Desarrollo Urbano Ambiental de Cerrillos (2015) documenta que el análisis urbano se realizó sobre el sector urbano definido por la Dirección General de Inmuebles, no sobre todo el departamento. La Ordenanza 379/2016 define límites del ejido urbano y zonas urbana, suburbana, rural y mixta.
- **Referencias normativas/documentales:** https://www.mininterior.gov.ar/planificacion/pdf/planes-loc/SALTA/Plan-de-desarrollo-Urbano-Ambiental-de-Cerrillos-Volumen-II.pdf y https://www.colarqsalta.org.ar/public/descargas/normativas/edilicias/ORD%20379_Plan%20de%20Desarrollo%20Urbano%20Ambiental.pdf
- **Regla de producto:** municipio, ejido urbano, localidad censal y departamento son geometrías/unidades distintas. No sustituir una por otra ni derivar el polígono urbano desde el límite departamental.

## Fuentes pendientes de validación

Siguen pendientes datos de energía y cortes eléctricos locales, tránsito, vuelos, transporte público, sensores, obras y normativa municipal de Cerrillos. La capa catastral provincial ya tiene una consulta dinámica implementada, pero su validación funcional y sus condiciones de reutilización comercial siguen pendientes. La conexión de cada fuente requiere confirmar cobertura geográfica, frecuencia, licencia, estabilidad técnica y posibilidad de uso comercial.

## Fuentes candidatas para la siguiente iteración

### Superficie construida y características morfológicas — GHSL / JRC

- **Producto prioritario:** GHS-BUILT-S R2023A, época 2018, resolución 10 m, variable BUFRAC (fracción de superficie construida por celda; NoData 255).
- **Complemento:** GHS-BUILT-C R2023A, época 2018, resolución 10 m. La capa FUN clasifica RES/NRES; la capa MSZ aporta clases morfológicas de asentamiento.
- **CRS de distribución 10 m:** World Mollweide (ESRI:54009).
- **Uso posible:** caracterizar continuidad y distribución del tejido construido, sin confundir celdas raster con huellas de edificios o parcelas.
- **Licencia:** datos abiertos del JRC; reutilización autorizada con reconocimiento de la fuente.
- **Referencias:** https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php y https://developers.google.com/earth-engine/datasets/catalog/JRC_GHSL_P2023A_GHS_BUILT_C
- **Distribución:** GeoTIFF por tiles de 100 × 100 km; el tile index oficial permite identificar el recorte sin descargar el mosaico global. La distribución 10 m E2018 usa World Mollweide (ESRI:54009), Byte, valores 0–100 y NoData 255.
- **Estado:** no integrado. Requiere identificar y descargar el tile oficial, validar CRS/NoData/rangos, recortar con el polígono urbano o administrativo correcto según el análisis y publicar como COG o tiles raster. No se incorpora a Git como binario pesado.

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
