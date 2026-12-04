# Matriz de referencia — BairesGrid → Yvy City

## Criterio

BairesGrid combina una maqueta urbana 3D con datos en vivo y capas ilustrativas claramente diferenciadas. Yvy City replica patrones de interacción y composición con implementación propia. No reutiliza código, assets ni datos privados del sitio de referencia.

Referencia funcional: https://bairesgrid.jpdjere.com/

## Funciones observadas en la referencia

| Componente | Qué aporta | Situación en Cerrillos |
|---|---|---|
| Escena urbana 3D | Calles, manzanas, edificios y relieve visual | Parcial: MapLibre/OpenFreeMap; extrusión con altura aproximada derivada de atributos OSM |
| Catastro y parcelas | Identificación de parcelas y atributos | Consulta provincial dinámica implementada; validación navegador y permiso comercial pendientes |
| Densidad y altura construida | Volumetría agregada derivada de satélite | Prioridad: GHSL-BUILT-S y GHS-BUILT-C a 10 m (2018) para tejido construido/morfología; GHSL-BUILT-H a 100 m sólo como contexto agregado, nunca como altura por edificio |
| Parques y espacio público | Áreas verdes, senderos, canchas, árboles | Parcial según cobertura OSM |
| Ferrocarril y transporte | Vías, estaciones y recorridos | Vías OSM si están mapeadas; posición real de servicios no conectada |
| Energía | Demanda, generación, centrales, subestaciones y líneas | Consulta dinámica OSM de líneas, subestaciones, centrales, generadores, torres y postes implementada; CAMMESA aporta contexto del SADI/regiones, no cortes de distribución por parcela en Cerrillos |
| Cortes eléctricos | Zonas afectadas y usuarios | ENRE es referencia para concesiones Edenor/Edesur en AMBA; no es una fuente de cortes para Cerrillos. Requiere datos de EDESA/ente provincial o convenio |
| Vuelos | Aeronaves ADS-B en movimiento | Candidato sujeto a cobertura local, términos de uso y validación; no mostrar si no hay señal verificable |
| Cielo y atmósfera | Nubes, viento, sol y luna | SMN ya conectado para observación de estación. Open-Meteo ofrece variables modeladas; su modalidad gratuita es no comercial, por lo que no se integra a un producto comercial sin contrato/permiso |
| Tránsito | Flujo vehicular | No hay feed local validado. No animar autos con patrones ficticios como si fueran datos reales |
| Elementos interactivos | Selección y ficha contextual | Parcial: popup de atributos para elementos y parcelas |

## Orden de implementación

1. **Consolidar escena urbana:** validar capas OSM reales disponibles en Cerrillos, cobertura de edificios, manzanas, calles, parques, agua, vías y equipamientos. Mostrar ausencia de datos cuando corresponda.
2. **Masa urbana por manzana:** obtener polígonos de manzana desde la red vial OSM; cruzarlos con GHS-BUILT-S BUFRAC 10 m y GHS-BUILT-H ANBH/AGBH 100 m (2018). Calcular una altura media por manzana ponderada por superficie construida, no asignar a cada edificio el valor del píxel. Usar esa altura para una masa agregada sobre la geometría de manzana, con una máscara de intensidad construida para evitar extruir manzanas vacías. GHS-BUILT-C MSZ 10 m puede aportar clasificación morfológica y bandas de altura como apoyo visual. El resultado es un modelo derivado/estimado por manzana, no una medición individual ni una geometría catastral oficial.
3. **Infraestructura energética:** inventariar subestaciones, centrales y líneas desde fuentes institucionales/OSM con procedencia y atributos. CAMMESA puede aportar series de demanda/generación del sistema o región cuando la granularidad corresponda; no inferir distribución municipal.
4. **Servicios locales:** solicitar a EDESA/organismo provincial datos de cortes, alimentadores, subestaciones y series históricas, junto con permiso de publicación.
5. **Cielo y vuelos:** evaluar cobertura ADS-B y proveedor meteorológico con términos comerciales compatibles. Mantener SMN como observación oficial y separar pronóstico/modelo de observación.
6. **Datos municipales:** incorporar obras, equipamientos, zonificación, movilidad y servicios sólo con fuentes municipales o convenios verificables.

## Reglas de representación

- Cada capa debe declarar fuente, fecha/época, cobertura, resolución/escala, licencia y tipo de dato (observado, modelado, derivado o ilustrativo).
- Un dato de departamento, región eléctrica o estación meteorológica no se debe rotular como dato puntual de la ciudad.
- No usar animaciones para insinuar telemetría inexistente.
- La falta de cobertura se representa como falta de dato, no como cero.
- Las capas con restricciones de licencia no se empaquetan ni redistribuyen hasta obtener autorización.
