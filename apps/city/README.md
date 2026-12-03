# Yvy City — Cerrillos

Aplicación municipal 3D autónoma, con ciclo de dependencias y build independientes de Yvy Core. Comparte repositorio Git, no runtime, lockfile, dependencias ni pipeline de compilación con el producto Core.

## Requisitos

- Node.js 22.12 o superior.
- npm incluido con Node.js.

## Desarrollo

Desde este directorio:

```bash
npm ci
npm run dev
```

## Validación

```bash
npm test
npm run build
npm run preview
```

El archivo `package-lock.json` fija el árbol completo de dependencias de esta aplicación. No instalar ni resolver dependencias desde la raíz del repositorio.

## Arquitectura

- `src/config/municipality.js`: configuración de instancia municipal y conectores.
- `src/map.js`: motor MapLibre, capas y selección contextual.
- `src/data/`: adaptadores de fuentes externas.
- `docs/FUENTES.md`: procedencia, licencia, cobertura y limitaciones.
- `docs/REFERENCIA_BAIRESGRID.md`: matriz funcional y plan de implementación.
- `docs/DECISIONES_DE_PRODUCTO.md`: decisiones multidisciplinarias, prioridades, contratos de datos y criterios de aceptación.

## Estado de datos

- Base cartográfica OpenFreeMap/OpenStreetMap, con vista inicial centrada en la cabecera urbana de San José de los Cerrillos (WGS84).
- Volumetría 3D cartográfica y estimada diferenciadas. La extracción regional Overture Buildings produjo 18.047 huellas en el bbox de trabajo y un PMTiles v3; el recorte no contiene alturas utilizables ni `building_part`. El PMTiles está validado como artefacto CI, pero todavía no se publica en hosting Yvy ni se conecta al mapa.
- Parcelas urbanas: consulta dinámica al servicio provincial de Salta; condiciones de reutilización comercial pendientes.
- Infraestructura eléctrica OSM: consulta manual y optativa vía Overpass; sólo prototipo, no servicio de producción.
- Meteorología: observación de la estación SMN más cercana, con distancia explícita.
- No incluye telemetría de cortes eléctricos, tránsito o vuelos.

## Reglas

No convertir datos regionales en indicadores municipales, no inferir cero ante falta de cobertura y no representar datos simulados como telemetría. Cada capa debe declarar fuente, fecha/época, escala/resolución, cobertura, licencia y tipo de evidencia.
