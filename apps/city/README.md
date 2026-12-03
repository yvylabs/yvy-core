# Yvy City — Cerrillos

Aplicación municipal 3D independiente dentro del monorepo Yvy Core. No reemplaza el catálogo, los dossiers ni los contratos de datos de Yvy Core.

## Desarrollo

Requiere Node.js 22 y las dependencias del monorepo instaladas con `pnpm install --frozen-lockfile` desde la raíz.

Desde la raíz del repositorio:

```bash
pnpm exec vite --config apps/city/vite.config.js apps/city
```

## Validación

Desde la raíz del repositorio:

```bash
node --test apps/city/tests/*.test.js
pnpm exec vite build --config apps/city/vite.config.js apps/city
pnpm exec vite preview --config apps/city/vite.config.js apps/city
```

## Arquitectura

- `src/config/municipality.js`: configuración de instancia municipal y conectores.
- `src/map.js`: motor MapLibre, capas y selección contextual.
- `src/data/`: adaptadores de fuentes externas.
- `docs/FUENTES.md`: procedencia, licencia, cobertura y limitaciones.
- `docs/REFERENCIA_BAIRESGRID.md`: matriz funcional y plan de implementación.
- `docs/DECISIONES_DE_PRODUCTO.md`: decisiones multidisciplinarias, prioridades, contratos de datos y criterios de aceptación.

La aplicación se construye de forma independiente desde este directorio. El build principal de Yvy Core no se modifica.

## Estado de datos

- Base cartográfica OpenFreeMap/OpenStreetMap.
- Volumetría aproximada derivada de atributos OSM; no equivale a alturas oficiales.
- Parcelas urbanas: consulta dinámica al servicio provincial de Salta; condiciones de reutilización comercial pendientes.
- Infraestructura eléctrica OSM: consulta manual y optativa vía Overpass; sólo prototipo, no servicio de producción.
- Meteorología: observación de la estación SMN más cercana, con distancia explícita.
- No incluye telemetría de cortes eléctricos, tránsito o vuelos.

## Reglas

No convertir datos regionales en indicadores municipales, no inferir cero ante falta de cobertura y no representar datos simulados como telemetría. Cada capa debe declarar fuente, fecha/época, escala/resolución, cobertura, licencia y tipo de evidencia.
