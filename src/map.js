import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const OVERLAYS = {
  buildings: { id: 'yvy-buildings-3d', sourceLayer: 'building', type: 'fill-extrusion' },
  parks: { id: 'yvy-parks', sourceLayer: 'park', type: 'fill' },
  water: { id: 'yvy-water', sourceLayer: 'water', type: 'fill' },
  rail: { id: 'yvy-rail', sourceLayer: 'transportation', type: 'line' },
};

function findLayerSource(style, sourceLayer) {
  const match = (style.layers || []).find((layer) => layer['source-layer'] === sourceLayer && layer.source);
  return match ? { source: match.source, sourceLayer: match['source-layer'] } : null;
}

export function createCityMap(container, config, onFeature) {
  const map = new maplibregl.Map({
    container, style: STYLE_URL, center: config.center, zoom: config.zoom,
    pitch: config.pitch, bearing: config.bearing, minZoom: config.minZoom,
    maxZoom: config.maxZoom, maxPitch: 75, attributionControl: true,
    cooperativeGestures: true,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: true, showZoom: false, visualizePitch: true }), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: 'metric' }), 'bottom-left');

  const available = new Set();
  const featureLayers = [];

  map.once('style.load', () => {
    const style = map.getStyle();
    const specs = [
      {
        key: 'buildings', paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['to-number', ['get', 'render_height'], 0], 0, '#687780', 24, '#93a4a8', 80, '#c1cbc7'],
          'fill-extrusion-height': ['to-number', ['get', 'render_height'], 0],
          'fill-extrusion-base': ['to-number', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.9, 'fill-extrusion-vertical-gradient': true,
        }, layout: {}, minzoom: 14, filter: ['all', ['has', 'render_height'], ['>', ['to-number', ['get', 'render_height'], 0], 0]],
      },
      { key: 'parks', paint: { 'fill-color': '#6d967b', 'fill-opacity': 0.42, 'fill-outline-color': '#a3c4a7' }, layout: {}, minzoom: 10 },
      { key: 'water', paint: { 'fill-color': '#477d91', 'fill-opacity': 0.52, 'fill-outline-color': '#8ab5c1' }, layout: {}, minzoom: 8 },
      { key: 'rail', paint: { 'line-color': '#d5b77b', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 3], 'line-dasharray': [2, 1] }, layout: {}, minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]] },
    ];
    for (const spec of specs) {
      const definition = OVERLAYS[spec.key];
      const source = findLayerSource(style, definition.sourceLayer);
      if (!source) continue;
      if (map.getLayer(definition.id)) { available.add(spec.key); featureLayers.push(definition.id); continue; }
      const firstSymbol = (style.layers || []).find((layer) => layer.type === 'symbol');
      map.addLayer({
        id: definition.id, type: definition.type, source: source.source,
        'source-layer': source.sourceLayer, minzoom: spec.minzoom,
        ...(spec.filter ? { filter: spec.filter } : {}),
        layout: { visibility: 'visible', ...spec.layout }, paint: spec.paint,
      }, firstSymbol?.id);
      available.add(spec.key);
      featureLayers.push(definition.id);
    }

    map.on('click', (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: featureLayers.filter((id) => map.getLayer(id)) });
      const feature = hits[0];
      if (!feature) return;
      const props = feature.properties || {};
      const title = props.name || props['name:es'] || props.class || props.type || 'Elemento urbano';
      const details = Object.entries(props).filter(([key, value]) => value !== null && value !== '' && !['name', 'name:es'].includes(key)).slice(0, 5);
      onFeature?.({ title: String(title), details, coordinates: event.lngLat });
    });
    map.on('mousemove', (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: featureLayers.filter((id) => map.getLayer(id)) });
      map.getCanvas().style.cursor = hits.length ? 'pointer' : '';
    });
  });

  map.setOverlayVisible = (key, visible) => {
    const id = OVERLAYS[key]?.id;
    if (id && map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  };
  map.hasOverlay = (key) => available.has(key);
  return map;
}
