import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export function createCityMap(container, config) {
  const map = new maplibregl.Map({
    container,
    style: STYLE_URL,
    center: config.center,
    zoom: config.zoom,
    pitch: config.pitch,
    bearing: config.bearing,
    minZoom: config.minZoom,
    maxZoom: config.maxZoom,
    maxPitch: 75,
    attributionControl: true,
    cooperativeGestures: true,
  });

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');

  let buildingLayerId = null;
  let buildingLayerAvailable = false;

  map.once('style.load', () => {
    const style = map.getStyle();
    const sourceId = Object.keys(style.sources || {}).find((id) => {
      const source = style.sources[id];
      return source.type === 'vector' && source.url;
    });
    if (!sourceId) return;

    const sourceLayers = new Set(
      (style.layers || []).map((layer) => layer['source-layer']).filter(Boolean),
    );
    if (!sourceLayers.has('building')) return;

    buildingLayerId = 'yvy-city-buildings-3d';
    if (map.getLayer(buildingLayerId)) return;

    const labelLayer = (style.layers || []).find((layer) => layer.type === 'symbol');
    map.addLayer({
      id: buildingLayerId,
      type: 'fill-extrusion',
      source: sourceId,
      'source-layer': 'building',
      minzoom: 14,
      filter: ['all', ['!=', ['get', 'hide_3d'], true]],
      paint: {
        'fill-extrusion-color': [
          'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8],
          0, '#64717b', 30, '#9ba8ad', 90, '#c2c9c8',
        ],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.88,
        'fill-extrusion-vertical-gradient': true,
      },
    }, labelLayer?.id);
    buildingLayerAvailable = true;
  });

  map.setBuildingsVisible = (visible) => {
    if (!buildingLayerId || !map.getLayer(buildingLayerId)) return;
    map.setLayoutProperty(buildingLayerId, 'visibility', visible ? 'visible' : 'none');
  };
  map.hasBuildingLayer = () => buildingLayerAvailable;

  return map;
}
