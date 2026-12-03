/**
 * URL del PMTiles regional de Overture.
 * Se configura en el entorno de despliegue; nunca se usa el artefacto temporal de CI.
 */
export function getOvertureTilesetUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || !url.pathname.toLowerCase().endsWith('.pmtiles')) return null;
    return url.toString();
  } catch {
    return null;
  }
}
