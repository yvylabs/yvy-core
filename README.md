# Yvy City

Base liviana para experiencias urbanas 3D multi-municipio de Yvy Labs.

## Principios

- Una sola aplicación; cada municipio se define por configuración y datos.
- El código compartido no contiene nombres, coordenadas ni reglas municipales hardcodeadas.
- No se incluyen capas vacías, datos ficticios, dependencias especulativas ni módulos sin uso.
- Los datos municipales se incorporan como paquetes independientes, con fuente, fecha de corte y licencia.
- La base cartográfica se distingue visualmente de los datos oficiales del municipio.

## Desarrollo

Requiere Node.js 22.

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Municipios

La configuración activa se define en `src/config/municipality.js`. La primera instancia es Cerrillos ciudad, Salta.

Para sumar un municipio:
1. Crear su configuración y su paquete de datos.
2. Registrar las fuentes, fechas de corte, cobertura y licencias.
3. Activar únicamente las capas que tengan datos validados.
4. No modificar el motor compartido para introducir particularidades locales.

## Estado actual

Incluye mapa MapLibre, navegación, vista inclinada, extrusión 3D con alturas aproximadas derivadas de atributos OSM (sin atribución de alturas oficiales), parcelas urbanas consultadas dinámicamente al catastro provincial de Salta y observaciones meteorológicas oficiales del SMN. La consulta de infraestructura eléctrica OSM es opt-in, cacheada en el navegador y sólo orientativa; el endpoint público no es infraestructura de producción ni informa cortes o estado operativo. El módulo meteorológico muestra la estación más cercana y su distancia; no interpola el dato ni lo presenta como medición puntual en Cerrillos. No se simulan datos municipales, movilidad ni sensores.

## Fuentes y atribución

- Cartografía base: OpenFreeMap / OpenStreetMap contributors. La atribución de OSM se conserva en pantalla.
- Observaciones meteorológicas: Servicio Meteorológico Nacional (SMN), endpoint público `/map_items/weather`. Los datos abiertos del SMN se publican bajo CC BY 2.5 Argentina.
- Parcelas: servicio catastral provincial de Salta, consulta dinámica sin redistribución; autorización comercial pendiente.
- Infraestructura eléctrica cartografiada: OpenStreetMap vía Overpass regional sudamericano; activación manual, caché local y limitaciones de servicio público. No usar el endpoint compartido para producción comercial.
- Registro de procedencia, cobertura, licencias y limitaciones: `docs/FUENTES.md`.
