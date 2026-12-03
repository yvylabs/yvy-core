/**
 * Configuración de la instancia municipal activa.
 * El motor compartido no debe contener coordenadas ni nombres locales.
 */
export const municipality = Object.freeze({
  id: 'cerrillos-salta',
  name: 'Cerrillos',
  province: 'Salta',
  country: 'Argentina',
  // Cabecera urbana de San José de los Cerrillos; lon/lat (WGS84).
  center: [-65.48803, -24.90372],
  zoom: 14.2,
  pitch: 58,
  bearing: -18,
  minZoom: 11,
  maxZoom: 20,
  power: {
    endpoint: 'https://ovp.dresel.systems/api-sa/interpreter',
    minZoom: 12,
    enabled: false,
    attribution: '© OpenStreetMap contributors · ODbL',
    sourceLabel: 'OpenStreetMap · infraestructura cartografiada',
    timeoutMs: 25000,
  },
  cadastre: {
    endpoint: 'https://sigsa.inmuebles.gov.ar/server/rest/services/Servicio_GIS/Mapa_Catastral_Salta/MapServer/2/query',
    where: 'TIPO = 0',
    minZoom: 13,
    fields: 'OBJECTID,CATASTRO,LOCALID,SECCION,NRO_MANZANA,LET_MANZANA,NRO_PARCELA,LET_PARCELA,TIPO,FINCA,FECHAMOD,NROPUERTA',
    attribution: 'Dirección General de Inmuebles · Gobierno de Salta',
    sourceLabel: 'Catastro provincial · Dirección General de Inmuebles',
    detailFields: {
      CATASTRO: 'Catastro', LOCALID: 'Localidad', SECCION: 'Sección',
      NRO_MANZANA: 'Manzana', LET_MANZANA: 'Letra de manzana',
      NRO_PARCELA: 'Parcela', LET_PARCELA: 'Letra de parcela',
      FINCA: 'Finca', NROPUERTA: 'Número de puerta', FECHAMOD: 'Modificación',
    },
  },
});
