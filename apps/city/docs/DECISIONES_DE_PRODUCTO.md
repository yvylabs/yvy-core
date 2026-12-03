# Decisiones de producto y arquitectura — Yvy City / Cerrillos

## 1. Definición del producto

Yvy City es un producto web municipal autónomo para equipos de gobierno y planificación. Permite recorrer la ciudad, inspeccionar elementos y relacionar infraestructura con evidencia territorial. Tiene ciclo de vida, runtime, dependencias, lockfile, build y despliegue propios. No hereda módulos, componentes, contratos internos ni procesos de ejecución de otros productos. Puede integrar servicios externos únicamente mediante APIs documentadas y contratos explícitos.

**Promesa funcional:** cada elemento visible debe poder responder qué es, de dónde sale el dato, qué fecha o época representa, qué cobertura tiene y qué no permite concluir.

## 2. Decisiones del equipo multidisciplinario

| Disciplina | Decisión | Motivo |
|---|---|---|
| Producto municipal | Priorizar inspección parcelaria, tejido construido, infraestructura y contexto ambiental | Casos de uso concretos; evitar un catálogo de capas sin propósito |
| Arquitectura | Aplicación autónoma con toolchain y ciclo de entrega propios | Sin dependencias de runtime, módulos, lockfile ni pipeline de otros productos |
| Ingeniería geoespacial | Reutilizar el estilo Liberty y su extrusión 3D cuando exista | Evita capas duplicadas y conserva el comportamiento del proveedor |
| Datos / teledetección | Priorizar GHSL built-up surface 10 m para morfología; no usar altura GHSL 100 m como altura edilicia | La escala de 100 m no soporta afirmaciones por edificio o parcela |
| Diseño UX | Una escena principal, controles discretos, panel lateral y fichas contextuales | Mantener jerarquía visual y reducir ruido de capas |
| Gobierno de datos | Fuente, fecha, escala/resolución, cobertura, licencia y tipo de evidencia por capa | Trazabilidad y límites explícitos |
| Infraestructura | Fuentes públicas sólo bajo demanda y con límites; sin backend ni servicios pagos en esta etapa | Mantener costo cero y no simular disponibilidad operativa |
| Geomática / ordenamiento | Mantener separados límite municipal, ejido urbano, localidad censal y departamento | Son unidades territoriales distintas, con efectos legales y estadísticos diferentes |
| Seguridad / legal | No distribuir catastro ni datos con licencia incierta sin autorización | Separar acceso técnico de derecho de reutilización comercial |

## 3. Priorización funcional

### P0 — Base confiable

- Escena MapLibre/OpenFreeMap con navegación, orientación y selección contextual.
- Reutilizar la extrusión 3D del estilo para edificios con altura cartográfica.
- Completar la lectura volumétrica con una capa diferenciada para huellas sin altura: 3,2 m por nivel cuando exista `building:levels`/`levels`; fallback ilustrativo de 3,2 m cuando no haya niveles. No presentar estas alturas como observadas.
- El control de edificios conmuta ambas capas; excluir objetos `hide_3d` y evitar doble extrusión.
- Estados diferenciados: cargando, disponible, vacío, fuera de escala, desactivado y no disponible.
- Panel de procedencia y limitaciones.
- Diseño responsive, controles accesibles por teclado y foco visible.

**Criterio de aceptación:** no hay doble extrusión, las alturas medidas/etiquetadas se distinguen de las alturas modeladas, el fallback volumétrico se declara como ilustrativo, el mapa no muestra estados de fuente como si fueran telemetría y la UI distingue ausencia de datos de error.

### P0.5 — Huellas y volumetría edilicia de alta cobertura

- Incorporar Overture Maps Buildings como fuente prioritaria de huellas, manteniendo OSM como contribución prioritaria dentro de su conflación.
- Extraer el ámbito de Cerrillos desde los GeoParquet oficiales y producir PMTiles vectoriales propios; no servir el dataset global directamente al navegador.
- Usar `building_part` cuando exista para representar cambios de altura/volumen dentro de un mismo edificio.
- Resolver altura por jerarquía de evidencia: `height` + `min_height`; `num_floors` como estimación documentada; masa ilustrativa separada cuando falten atributos.
- Conservar fuente, release, ID, fecha y licencia por feature o por lote; revisar topología y falsos positivos en el tejido local antes de publicar.

**Criterio de aceptación:** cobertura edilicia ampliada sin duplicados, selección por edificio, procedencia trazable y separación visual entre altura informada y volumen inferido. La calidad de fuentes ML se valida localmente; no se presume precisión uniforme en el Sur Global.

### P1 — Evidencia urbana

- Catastro provincial como consulta de referencia, sujeto a autorización y prueba funcional.
- GHSL built-up surface 2018 a 10 m como contexto de superficie construida; imagen regional estática integrada, con procedencia y límites documentados.
- GHSL settlement characteristics 2018 a 10 m para contexto funcional RES/NRES o morfológico, sólo con leyenda y metodología documentadas.
- Catastro y tejido construido no se fusionan: parcela, edificio y celda raster son unidades distintas.

**Criterio de aceptación:** el raster se presenta como evidencia agregada de 2018, con resolución y NoData explícitos; nunca se asigna directamente a cada parcela como si fuera una medición predial.

### P2 — Infraestructura y servicios

- Inventario OSM de energía, equipamientos, ferrocarril e hidrografía como cartografía colaborativa.
- Solicitar a EDESA/organismo provincial datos oficiales de alimentadores, subestaciones, cortes y series, con permiso de publicación.
- Incorporar obras, zonificación, servicios, movilidad y equipamientos municipales mediante convenios o datos abiertos verificables.

**Criterio de aceptación:** un inventario OSM nunca se etiqueta como red operativa; un corte de suministro sólo se muestra con fuente oficial, ámbito, vigencia y hora de actualización.

### P3 — Atmósfera y movilidad en vivo

- SMN permanece como observación de estación, con distancia y hora de reporte.
- Pronósticos/modelos se separan de observaciones.
- Vuelos ADS-B sólo tras validar cobertura local, proveedor, términos de uso y atribución.
- Tránsito sólo con feed local verificable; no se animan vehículos para sugerir flujo real sin telemetría.

**Criterio de aceptación:** toda variable en vivo declara timestamp, latencia, cobertura y proveedor; si no hay señal, se informa como no disponible.

## 4. Decisión de teledetección: qué GHSL usar

1. **Primario:** `GHS_BUILT_S_E2018_GLOBE_R2023A_54009_10_V1_0`, GHS-BUILT-S R2023A, época 2018, 10 m, `BUFRAC` (Byte, 0–100; NoData 255). La resolución 10 m corresponde a E2018; no asumir una serie multitemporal 10 m. Describe superficie construida agregada por celda; sirve para caracterizar tejido urbano, no para delimitar edificios individuales.
2. **Complementario:** GHS-BUILT-C R2023A, época 2018, 10 m. `FUN`: 0 no construido, 1 residencial, 2 no residencial (NoData 255); `MSZ`: clases morfológicas 1–25 (NoData 255). Debe explicarse su taxonomía.
3. **Contexto:** GHS-BUILT-H R2023A, época 2018, 100 m. La altura media es una estadística de celda; no se debe extruir cada edificio ni asignar a una parcela.

Fuentes oficiales:
- GHS-BUILT-S: https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php
- GHS-BUILT-H: https://human-settlement.emergency.copernicus.eu/download.php?ds=builtH
- Catálogo JRC / documentación técnica: https://human-settlement.emergency.copernicus.eu/documents/GHSL_Data_Package_2023.pdf

**Pipeline regional:** descargar sólo el tile oficial E2018 10 m que intersecta el ámbito técnico de Cerrillos; validar CRS, tipo, NoData y rango; recortar y reproyectar a EPSG:4326; aplicar una rampa de color transparente y exportar PNG RGBA. El resultado se sirve como `image` source de MapLibre desde el mismo origen, con control de visibilidad apagado por defecto. Se incorpora al repositorio sólo si pesa ≤25 MiB; el GeoTIFF original nunca se versiona. El recorte actual usa un bbox técnico y no representa el límite municipal ni el ejido. No requiere COG server, PMTiles raster, R2, Worker ni backend.

## 5. Contratos de datos por capa

Cada adaptador debe publicar un descriptor equivalente a:

- `id`, `title`, `provider`, `sourceUrl`
- `dataType`: observed | modeled | derived | volunteered | illustrative
- `observedAt` o `epoch`
- `spatialResolution` o `scale`
- `coverage`
- `license` y `attribution`
- `refreshPolicy`, `cacheTtl`, `availability`
- `limitations`

No se deben fusionar unidades espaciales distintas sin una metodología de agregación reproducible.

## 6. Bloqueos para producción

1. Autorización escrita para uso comercial del servicio catastral provincial o reemplazo por una fuente con licencia compatible.
2. Sustituir consultas públicas intensivas por datos estáticos regionales y cacheados. No agregar backend ni proveedor pago mientras no exista financiación y una necesidad operativa demostrada.
3. Validación visual y funcional en navegador de cobertura, CORS, selección y rendimiento.
4. Validación geométrica y jurídica de la capa provincial de límites municipales; solicitar a DGI/Municipio el vector oficial del ejido urbano establecido por Ordenanza 379/2016. El Anexo I es un plano escaneado, no un dataset georreferenciado; la identificación del servicio municipal no equivale a validación ni a licencia de uso.
5. Convenios o datasets municipales para datos operativos.

## 7. Modelo territorial de Cerrillos

Se deben conservar cuatro unidades diferenciadas y versionadas:

1. **Departamento Cerrillos:** unidad político-administrativa provincial; no representa el alcance de la ciudad.
2. **Municipio de Cerrillos:** jurisdicción de gobierno local; la IDE provincial publica una capa poligonal de límites municipales con atributos `NOMBRE`, `LEY` y `DEPARTAMENTO`. La geometría y sus condiciones de reutilización aún deben validarse.
3. **Ejido urbano:** ámbito definido por la Ordenanza 379/2016, artículo 5, y el Anexo I / Gráfico I. El PDF normativo contiene un plano parcelario y una descripción de límites, pero no una geometría vectorial descargable. El anexo es referencia documental para georreferenciación y control, no polígono listo para producción. No se debe inferir del polígono municipal ni del catastro visible.
4. **Localidad censal Cerrillos:** unidad estadística del INDEC basada en continuidad física; su licencia publicada no está especificada y su finalidad es estadística.

La vista inicial puede centrarse en el tejido urbano, pero el encuadre y las consultas deben poder distinguir estos ámbitos. Ninguna capa de contexto se recorta o etiqueta como municipal sin declarar qué geometría se usó.

## 8. No objetivos

- No reconstruir ni copiar código, assets o datos privados de BairesGrid.
- No convertir el producto en un visor GIS genérico.
- No inventar alturas, densidades, cortes, vuelos, tránsito o sensores.
- No usar datos departamentales como si fueran de la ciudad.
- No introducir dependencias, compatibilidad ni capas de transición con sistemas heredados.
