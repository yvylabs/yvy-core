/**
 * PMTiles regional servido desde el mismo origen que la aplicación.
 * El hosting estático evita R2, Workers, credenciales y costos operativos.
 */
export function getOvertureTilesetUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const candidate = value.trim();
  if (candidate.startsWith('/') && !candidate.startsWith('//') && candidate.toLowerCase().endsWith('.pmtiles')) {
    return candidate;
  }
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'https:' || url.username || url.password || !url.pathname.toLowerCase().endsWith('.pmtiles')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Clasifica la evidencia vertical sin convertir ausencia de datos en altura medida.
 * La altura por niveles y el fallback son convenciones de visualización, no mediciones.
 */
export function classifyOvertureVerticalEvidence(properties = {}) {
  const height = Number(properties.height);
  const floors = Number(properties.num_floors);
  const minHeight = Number(properties.min_height);
  if (Number.isFinite(height) && height > 0) {
    const capped = height > 80;
    return {
      kind: 'source-height',
      height: Math.min(80, height),
      label: 'Altura de fuente: ' + height + ' m' + (capped ? ' · visualización limitada a 80 m' : ''),
      base: Number.isFinite(minHeight) && minHeight > 0 && minHeight < Math.min(80, height) ? minHeight : 0,
    };
  }
  if (Number.isFinite(floors) && floors > 0) {
    const estimatedHeight = floors * 3.2;
    const capped = estimatedHeight > 80;
    return {
      kind: 'estimated-levels',
      height: Math.min(80, estimatedHeight),
      label: 'Estimación: ' + floors + ' niveles × 3,2 m' + (capped ? ' · visualización limitada a 80 m' : ''),
      base: Number.isFinite(minHeight) && minHeight > 0 && minHeight < Math.min(80, estimatedHeight) ? minHeight : 0,
    };
  }
  return {
    kind: 'illustrative',
    height: 3.2,
    label: 'Volumen ilustrativo: 3,2 m',
    base: Number.isFinite(minHeight) && minHeight > 0 ? minHeight : 0,
  };
}
