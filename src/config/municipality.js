/**
 * Configuración de la instancia municipal activa.
 * El motor compartido no debe contener coordenadas ni nombres locales.
 */
export const municipality = Object.freeze({
  id: 'cerrillos-salta',
  name: 'Cerrillos',
  province: 'Salta',
  country: 'Argentina',
  center: [-65.486, -25.422],
  zoom: 14.2,
  pitch: 58,
  bearing: -18,
  minZoom: 11,
  maxZoom: 20,
});
