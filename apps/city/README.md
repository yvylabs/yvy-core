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
- `src/data/overture.js`: validación estricta del endpoint PMTiles regional.
- `docs/FUENTES.md`: procedencia, licencia, cobertura y limitaciones.
- `docs/REFERENCIA_BAIRESGRID.md`: matriz funcional y plan de implementación.
- `docs/DECISIONES_DE_PRODUCTO.md`: decisiones multidisciplinarias, prioridades, contratos de datos y criterios de aceptación.

## Estado de datos

- Base cartográfica OpenFreeMap/OpenStreetMap, con vista inicial centrada en la cabecera urbana de San José de los Cerrillos (WGS84).
- Volumetría 3D cartográfica y estimada diferenciadas. Overture produjo 18.047 huellas; el overlay complementario conserva 17.596 de fuentes no OSM y excluye 451 registros OSM para mantener la capa base sin duplicación deliberada. PMTiles v3 generado (2.112.447 bytes). El recorte no contiene alturas utilizables ni `building_part`. El cliente PMTiles está integrado, pero se activa únicamente si `VITE_OVERTURE_BUILDINGS_URL` apunta a un archivo `.pmtiles` público por HTTPS. El artefacto CI no se usa como endpoint de producción.
- Parcelas urbanas: consulta dinámica al servicio provincial de Salta; condiciones de reutilización comercial pendientes.
- Infraestructura eléctrica OSM: consulta manual y optativa vía Overpass; sólo prototipo, no servicio de producción.
- Meteorología: observación de la estación SMN más cercana, con distancia explícita.
- No incluye telemetría de cortes eléctricos, tránsito o vuelos.

## Reglas

No convertir datos regionales en indicadores municipales, no inferir cero ante falta de cobertura y no representar datos simulados como telemetría. Cada capa debe declarar fuente, fecha/época, escala/resolución, cobertura, licencia y tipo de evidencia.

## Conexión del tileset Overture

1. Publicar `cerrillos-buildings.pmtiles` en un bucket/host propio con soporte de solicitudes HTTP Range y CORS para el dominio de Yvy City.
2. Configurar `VITE_OVERTURE_BUILDINGS_URL` con la URL HTTPS pública del archivo antes del build.
3. El cliente valida que la URL sea HTTPS, sin credenciales embebidas y con extensión `.pmtiles`.
4. El pipeline excluye del overlay los registros cuya fuente es OpenStreetMap. Así se conservan las extrusiones OSM con altura cartográfica y Overture aporta huellas complementarias; la conflación de Overture prioriza OSM. El control «Edificios 3D» conmuta ambas fuentes.
5. La altura se interpreta así: `height` positivo = atributo vertical de la fuente; en su ausencia, `num_floors × 3,2 m` = estimación; sin ambos, `3,2 m` = volumen ilustrativo. Ninguno se presenta como medición municipal.

No configurar la URL con enlaces de descarga de GitHub Actions: los artefactos de CI son temporales y no constituyen hosting de tiles.

## Publicación del PMTiles en Cloudflare R2

El Worker aislado de `tiles-worker/` entrega el archivo desde el bucket R2 existente `yvy-data`. No publica el bucket directamente: fija la clave servida, admite `GET`, `HEAD` y rangos de bytes (incluidos sufijos), responde `206`/`416` correctamente y limita CORS a un origen explícito.

Desde `apps/city/tiles-worker`:

```bash
npx wrangler@4 login
npx wrangler@4 r2 object put yvy-data/city/cerrillos-buildings.pmtiles \
  --file ./cerrillos-buildings.pmtiles \
  --content-type application/vnd.pmtiles
npx wrangler@4 deploy --var CORS_ORIGIN:https://city.example
```

`https://city.example` es un ejemplo reservado: reemplazarlo por el origen exacto de producción (esquema + host, sin ruta). El archivo debe descargarse del artefacto validado del workflow `Yvy City Buildings` antes de ejecutar la carga. No subir el ZIP del artefacto ni usar la URL temporal de Actions. El dominio del Worker se obtiene de Cloudflare tras el deploy; usar esa URL en `VITE_OVERTURE_BUILDINGS_URL` y reconstruir Yvy City.

Antes de habilitar el overlay en producción, comprobar desde el dominio final:
- `HEAD` devuelve `200`, tamaño y `Accept-Ranges: bytes`.
- `GET` con `Range: bytes=0-63` devuelve `206`, `Content-Range` y 64 bytes.
- `OPTIONS` devuelve `204` con `Access-Control-Allow-Origin` igual al origen autorizado.
- Un origen distinto recibe `403`.

No se incluyó credencial, dominio supuesto ni despliegue automático. La cuenta Cloudflare debe autorizarse localmente con Wrangler; el binding apunta al bucket ya declarado para Yvy.
