# Yvy City

Base liviana para experiencias urbanas 3D multi-municipio de Yvy Labs.

## Principios

- Una sola aplicación; cada municipio se define por configuración y datos.
- El código compartido no contiene nombres, coordenadas ni reglas municipales hardcodeadas.
- No se incluyen capas vacías, datos ficticios, dependencias especulativas ni módulos sin uso.
- Los datos municipales se incorporan como paquetes independientes, con fuente, fecha de corte y licencia.
- La base cartográfica se distingue visualmente de los datos oficiales del municipio.

## Desarrollo

Requiere Node.js 22 y pnpm.

```bash
pnpm install
pnpm dev
```

## Build

```bash
pnpm build
pnpm preview
```

## Municipios

La configuración activa se define en `src/config/municipality.js`. La primera instancia es Cerrillos ciudad, Salta.

Para sumar un municipio:
1. Crear su configuración y su paquete de datos.
2. Registrar las fuentes, fechas de corte, cobertura y licencias.
3. Activar únicamente las capas que tengan datos validados.
4. No modificar el motor compartido para introducir particularidades locales.

## Estado actual

Esqueleto inicial: mapa MapLibre, navegación, vista inclinada y extrusión 3D de edificios cuando la capa esté disponible en el estilo base. Todavía no incluye datos municipales propios, movilidad en tiempo real, sensores ni capas de riesgo. No se simulan esos datos.

## Atribución

El estilo y los tiles base se sirven desde OpenFreeMap. La cartografía derivada de OpenStreetMap debe conservar la atribución correspondiente a OpenStreetMap contributors.
