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
2. **Masa urbana agregada:** usar GHS-BUILT-C R2023A (2018, 10 m) como primera candidata para las clases morfológicas y de altura del tejido construido; combinarla con GHS-BUILT-S (BUFRAC, 10 m) para delimitar intensidad/superficie construida. Las clases MSZ de GHS-BUILT-C codifican bandas de altura (residencial y no residencial) derivadas de GHS-BUILT-H y espacializadas a 10 m mediante componentes conectados. No son alturas medidas por edificio ni límites catastrales de manzana. GHS-BUILT-H nativo sigue siendo 100 m; usar sus valores como si fueran alturas independientes por parcela sería incorrecto. Generar polígonos agregados a partir de las unidades espaciales GHSL y validar su continuidad/encaje con las manzanas OSM, sin atribuir precisión parcelaria.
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
