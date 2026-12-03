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
- El recorte no contiene alturas utilizables ni `building_part`. La huella no equivale a altura medida.
- Parcelas urbanas: consulta dinámica al servicio provincial de Salta; condiciones de reutilización comercial pendientes.
- Infraestructura eléctrica OSM: consulta optativa vía Overpass; no es telemetría operativa.
- Meteorología: observación de la estación SMN más cercana, con distancia explícita.
- No incluye telemetría de cortes eléctricos, tránsito ni vuelos.

## Reglas de evidencia

No convertir datos regionales en indicadores municipales, no inferir cero ante falta de cobertura y no representar datos simulados como telemetría. Cada capa debe declarar fuente, fecha/época, escala/resolución, cobertura, licencia y tipo de evidencia.

La volumetría vertical se clasifica así:
- `height` positivo: atributo vertical de la fuente.
- `num_floors × 3,2 m`: estimación, no medición.
- Sin atributos verticales: volumen ilustrativo de 3,2 m.

El pipeline excluye del overlay los registros cuya fuente es OpenStreetMap. Overture aporta huellas complementarias; la conflación de Overture prioriza OSM. La validación visual local sigue siendo necesaria para detectar solapamientos residuales.

## Actualización del dataset

El workflow `.github/workflows/city-buildings.yml` descarga la publicación regional de Overture, valida geometrías, identificadores y procedencia, prepara el overlay no OSM y genera PMTiles. Si el archivo cambia, actualiza el asset estático en el branch de trabajo. El job de City ejecuta tests y build sobre ese cambio.

No incorporar GeoJSON crudo ni extractos regionales sin procesar al repositorio. Mantener el PMTiles compacto, regional, trazable y por debajo del límite de tamaño.
