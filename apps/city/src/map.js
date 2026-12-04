import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { fetchPowerInfrastructure } from './data/power.js';
import { Protocol } from 'pmtiles';
import ghslConfig from '../data/ghsl/config.json';
import { classifyOvertureVerticalEvidence, getOvertureTilesetUrl } from './data/overture.js';

const OVERTURE_URL = getOvertureTilesetUrl(import.meta.env?.VITE_OVERTURE_BUILDINGS_URL || '/data/cerrillos-buildings.pmtiles');
const GOOGLE_BUILDINGS_URL = import.meta.env?.VITE_GOOGLE_BUILDINGS_URL || null;
if (OVERTURE_URL) {
  const pmtilesProtocol = new Protocol();
  maplibregl.addProtocol('pmtiles', pmtilesProtocol.tile);
}

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const OVERLAYS = {
  parcels: { id: 'yvy-cadastral-parcels' },
  ghsl: { id: 'yvy-ghsl-built-2018' },
  power: { ids: ['yvy-power-areas', 'yvy-power-lines', 'yvy-power-points'] },
  buildings: { id: 'yvy-buildings-3d', ids: ['yvy-buildings-3d', 'yvy-buildings-3d-estimated', 'yvy-overture-buildings', 'yvy-overture-buildings-3d'], sourceLayer: 'building', type: 'fill-extrusion' },
  parks: { id: 'yvy-parks', sourceLayer: 'park', type: 'fill' },
  water: { id: 'yvy-water', sourceLayer: 'water', type: 'fill' },
  rail: { id: 'yvy-rail', sourceLayer: 'transportation', type: 'line' },
};

function findLayerSource(style, sourceLayer) {
  const match = (style.layers || []).find((layer) => layer['source-layer'] === sourceLayer && layer.source);
  return match ? { source: match.source, sourceLayer: match['source-layer'] } : null;
}

function queryUrl(endpoint, parameters) {
  const url = new URL(endpoint);
  for (const [key, value] of Object.entries(parameters)) url.searchParams.set(key, String(value));
  return url.toString();
}

async function fetchArcgisJson(endpoint, parameters, signal) {
  const response = await fetch(queryUrl(endpoint, parameters), { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Catastro HTTP ' + response.status);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || 'Error del servicio catastral');
  return payload;
}

function boundsParameters(bounds, where) {
  return {
    where,
    geometry: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()].join(','),
    geometryType: 'esriGeometryEnvelope',
    inSR: 4326,
    spatialRel: 'esriSpatialRelIntersects',
  };
}

async function fetchParcels(bounds, signal, cadastre) {
  const spatial = boundsParameters(bounds, cadastre.where || '1=1');
  const fields = cadastre.fields || '*';
  const result = await fetchArcgisJson(cadastre.endpoint, {
    ...spatial, outFields: fields, returnGeometry: true, outSR: 4326, f: 'geojson',
  }, signal);
  if (!result.exceededTransferLimit) return result;

  const ids = await fetchArcgisJson(cadastre.endpoint, { ...spatial, returnIdsOnly: true, f: 'json' }, signal);
  const objectIds = ids.objectIds || [];
  const features = [];
  for (let index = 0; index < objectIds.length; index += 400) {
    const chunk = objectIds.slice(index, index + 400);
    const page = await fetchArcgisJson(cadastre.endpoint, {
      objectIds: chunk.join(','), outFields: fields, returnGeometry: true, outSR: 4326, f: 'geojson',
    }, signal);
    features.push(...(page.features || []));
  }
  return { type: 'FeatureCollection', features };
}

function cadastralDetails(properties, fieldLabels = {}) {
  return Object.entries(fieldLabels)
    .filter(([key]) => properties[key] !== null && properties[key] !== undefined && properties[key] !== '')
    .map(([key, label]) => [label, properties[key]]);
}

export function createCityMap(container, config, onFeature, onCadastreStatus, onPowerStatus, onBaseStatus, onOvertureStatus, onGhslStatus) {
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
  let parcelRequest;
  let parcelTimer;
  let parcelSourceReady = false;
  let lastParcelBounds = '';
  let powerRequest;
  let powerTimer;
  let powerSourceReady = false;
  let powerVisible = config.power?.enabled === true;
  let lastPowerBounds = '';

  async function refreshParcels() {
    if (!parcelSourceReady || !map.getSource('yvy-cadastral')) return;
    const cadastre = config.cadastre;
    if (!cadastre?.endpoint) { onCadastreStatus?.('idle'); return; }
    if (map.getZoom() < (cadastre.minZoom ?? 13)) {
      parcelRequest?.abort();
      parcelRequest = null;
      lastParcelBounds = '';
      map.getSource('yvy-cadastral')?.setData({ type: 'FeatureCollection', features: [] });
      onCadastreStatus?.('zoom');
      return;
    }
    const bounds = map.getBounds();
    const boundsKey = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
      .map((value) => value.toFixed(4)).join(',');
    if (boundsKey === lastParcelBounds) return;
    lastParcelBounds = boundsKey;
    parcelRequest?.abort();
    parcelRequest = new AbortController();
    onCadastreStatus?.('loading');
    try {
      const data = await fetchParcels(bounds, parcelRequest.signal, cadastre);
      map.getSource('yvy-cadastral')?.setData(data);
      onCadastreStatus?.(data.features?.length ? 'connected' : 'empty');
    } catch (error) {
      if (error.name !== 'AbortError') {
        lastParcelBounds = '';
        map.getSource('yvy-cadastral')?.setData({ type: 'FeatureCollection', features: [] });
        onCadastreStatus?.('error');
      }
    }
  }

  async function refreshPower() {
    if (!powerSourceReady || !powerVisible || !map.getSource('yvy-power')) return;
    if (map.getZoom() < (config.power?.minZoom ?? 12)) {
      powerRequest?.abort();
      powerRequest = null;
      lastPowerBounds = '';
      map.getSource('yvy-power')?.setData({ type: 'FeatureCollection', features: [] });
      onPowerStatus?.('zoom');
      return;
    }
    const bounds = map.getBounds();
    const boundsKey = [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
      .map((value) => value.toFixed(3)).join(',');
    if (boundsKey === lastPowerBounds) return;
    lastPowerBounds = boundsKey;
    powerRequest?.abort();
    powerRequest = new AbortController();
    onPowerStatus?.('loading');
    try {
      const data = await fetchPowerInfrastructure(bounds, powerRequest.signal, config.power);
      map.getSource('yvy-power')?.setData(data);
      onPowerStatus?.(data.features.length ? 'connected' : 'empty');
    } catch (error) {
      if (error.name !== 'AbortError') {
        lastPowerBounds = '';
        map.getSource('yvy-power')?.setData({ type: 'FeatureCollection', features: [] });
        onPowerStatus?.('error');
      }
    }
  }

  let styleReady = false;
  map.on('error', (event) => {
    if (!styleReady) onBaseStatus?.('error');
    if (event.sourceId === 'yvy-overture-buildings') onOvertureStatus?.('error');
    if (event.sourceId === 'yvy-ghsl-built-2018') onGhslStatus?.('error');
  });
  map.on('sourcedata', (event) => {
    if (event.sourceId === 'yvy-overture-buildings' && event.isSourceLoaded) onOvertureStatus?.('connected');
    if (event.sourceId === 'yvy-ghsl-built-2018' && event.isSourceLoaded) onGhslStatus?.('connected');
  });
  map.once('style.load', () => {
    styleReady = true;
    onBaseStatus?.('connected');
    const style = map.getStyle();
    const [ghslWest, ghslSouth, ghslEast, ghslNorth] = ghslConfig.bbox_wgs84;
    map.addSource('yvy-ghsl-built-2018', {
      type: 'image',
      url: ghslConfig.output_image,
      coordinates: [[ghslWest, ghslNorth], [ghslEast, ghslNorth], [ghslEast, ghslSouth], [ghslWest, ghslSouth]],
      attribution: 'GHSL · European Commission, Joint Research Centre (JRC) · CC BY 4.0',
    });
    const ghslSymbol = (style.layers || []).find((layer) => layer.type === 'symbol');
    map.addLayer({
      id: OVERLAYS.ghsl.id,
      type: 'raster',
      source: 'yvy-ghsl-built-2018',
      paint: { 'raster-opacity': 0.68, 'raster-fade-duration': 0 },
      layout: { visibility: 'none' },
    }, ghslSymbol?.id);
    available.add('ghsl');
    onGhslStatus?.('configured');
    if (OVERTURE_URL) {
      map.addSource('yvy-overture-buildings', {
        type: 'vector',
        url: 'pmtiles://' + OVERTURE_URL,
        attribution: '© Overture Maps Foundation; includes OpenStreetMap contributors',
      });
      const firstSymbol = (style.layers || []).find((layer) => layer.type === 'symbol');
      // Overture contributes footprint geometry only: this regional extract has
      // no usable height/floor attributes, so it must never become fake 3D mass.
      map.addLayer({
        id: OVERLAYS.buildings.ids[2],
        type: 'fill',
        source: 'yvy-overture-buildings',
        'source-layer': 'building',
        minzoom: 14,
        filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['!', ['>', ['to-number', ['get', 'google_height_m_2023'], 0], 0]]],
        paint: {
          'fill-color': '#a7b8b2',
          'fill-opacity': 0.22,
          'fill-outline-color': '#c7d6cf',
        },
        layout: { visibility: 'visible' },
      }, firstSymbol?.id);
      map.addLayer({
        id: OVERLAYS.buildings.ids[3],
        type: 'fill-extrusion',
        source: 'yvy-overture-buildings',
        'source-layer': 'building',
        minzoom: 13,
        filter: ['all',
          ['==', ['geometry-type'], 'Polygon'],
          ['!', ['>', ['to-number', ['get', 'google_height_m_2023'], 0], 0]],
        ],
        paint: {
          // BairesGrid-style generic urban massing: every mapped footprint gets
          // a restrained illustrative volume until local height evidence exists.
          // This is explicitly a visualization convention, never a measured height.
          'fill-extrusion-color': ['interpolate', ['linear'], ['to-number', ['get', 'area'], 0], 0, '#82968d', 180, '#a9b9a8', 900, '#c6b99b'],
          'fill-extrusion-height': 3.2,
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.88,
          'fill-extrusion-vertical-gradient': true,
        },
        layout: { visibility: 'visible' },
      }, firstSymbol?.id);
      featureLayers.push(OVERLAYS.buildings.ids[3]);
      available.add('buildings');
      // Footprints without vertical evidence remain in plan; Google-supported
      // footprints receive individual estimated heights from the 2023 raster.
      onOvertureStatus?.('configured');
    } else {
      onOvertureStatus?.('unconfigured');
    }
    // Optional Google Open Buildings source: individual V3 footprints with
    // Temporal 2023 estimated heights sampled offline. Never invent a fallback
    // height; features without valid raster support are not extruded.
    if (GOOGLE_BUILDINGS_URL) {
      const googleSymbol = (style.layers || []).find((layer) => layer.type === 'symbol');
      map.addSource('yvy-google-open-buildings', {
        type: 'vector',
        url: 'pmtiles://' + GOOGLE_BUILDINGS_URL,
        attribution: 'Google Open Buildings V3 + 2.5D Temporal 2023 · estimated heights',
      });
      map.addLayer({
        id: 'yvy-google-open-buildings-3d',
        type: 'fill-extrusion',
        source: 'yvy-google-open-buildings',
        'source-layer': 'building',
        minzoom: 13,
        filter: ['all',
          ['==', ['geometry-type'], 'Polygon'],
          ['>', ['to-number', ['get', 'google_height_m_2023'], 0], 0],
        ],
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['to-number', ['get', 'google_height_m_2023'], 0], 0, '#82968d', 6, '#a7b9ad', 18, '#d4c39e', 45, '#e7d5b1'],
          'fill-extrusion-height': ['to-number', ['get', 'google_height_m_2023'], 0],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.96,
          'fill-extrusion-vertical-gradient': true,
        },
        layout: { visibility: 'visible' },
      }, googleSymbol?.id);
      featureLayers.push('yvy-google-open-buildings-3d');
      available.add('buildings');
    }

    const specs = [
      {
        key: 'buildings', paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['to-number', ['get', 'render_height'], 0], 0, '#687780', 24, '#93a4a8', 80, '#c1cbc7'],
          'fill-extrusion-height': ['to-number', ['get', 'render_height'], 0],
          'fill-extrusion-base': ['to-number', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.9, 'fill-extrusion-vertical-gradient': true,
        }, layout: {}, minzoom: 14, filter: ['all', ['has', 'render_height'], ['>', ['to-number', ['get', 'render_height'], 0], 0], ['!=', ['get', 'hide_3d'], true]],
      },
      { key: 'parks', paint: { 'fill-color': '#6d967b', 'fill-opacity': 0.42, 'fill-outline-color': '#a3c4a7' }, layout: {}, minzoom: 10 },
      { key: 'water', paint: { 'fill-color': '#477d91', 'fill-opacity': 0.52, 'fill-outline-color': '#8ab5c1' }, layout: {}, minzoom: 8 },
      { key: 'rail', paint: { 'line-color': '#d5b77b', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 3], 'line-dasharray': [2, 1] }, layout: {}, minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]] },
    ];
    for (const spec of specs) {
      const definition = OVERLAYS[spec.key];
      if (spec.key === 'buildings') {
        const existingExtrusion = (style.layers || []).find((layer) =>
          layer.type === 'fill-extrusion' && layer['source-layer'] === definition.sourceLayer && layer.source
        );
        if (existingExtrusion) {
          definition.ids[0] = existingExtrusion.id;
          map.setLayoutProperty(existingExtrusion.id, 'visibility', 'visible');
          available.add(spec.key);
          featureLayers.push(existingExtrusion.id);
          continue;
        }
      }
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

    // Preserve OSM-sourced extrusions and add a separate Overture overlay whose
    // pipeline excludes OSM-sourced footprints to reduce intentional duplication.
    // Fill OSM footprint gaps with explicitly estimated volumes.
    const buildingDefinition = OVERLAYS.buildings;
    const buildingSource = findLayerSource(style, buildingDefinition.sourceLayer);
    if (buildingSource && !map.getLayer(buildingDefinition.ids[1])) {
      const firstSymbol = (style.layers || []).find((layer) => layer.type === 'symbol');
      map.addLayer({
        id: buildingDefinition.ids[1], type: 'fill-extrusion',
        source: buildingSource.source, 'source-layer': buildingSource.sourceLayer,
        minzoom: 14,
        filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['!', ['>', ['to-number', ['get', 'render_height'], 0], 0]], ['any', ['>', ['to-number', ['get', 'building:levels'], 0], 0], ['>', ['to-number', ['get', 'levels'], 0]], ['>', ['to-number', ['get', 'google_height_m_2023'], 0], 0]], ['!=', ['get', 'hide_3d'], true]],
        paint: {
          'fill-extrusion-color': ['case', ['>', ['to-number', ['get', 'google_height_m_2023'], 0], 0], '#a7b8b2', '#82969a'],
          'fill-extrusion-height': ['min', 80, ['case', ['>', ['to-number', ['get', 'google_height_m_2023'], 0], 0], ['to-number', ['get', 'google_height_m_2023'], 0], ['*', 3.2, ['coalesce', ['to-number', ['get', 'building:levels']], ['to-number', ['get', 'levels']], 0]]]],
          'fill-extrusion-base': ['to-number', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.76,
          'fill-extrusion-vertical-gradient': true,
        },
        layout: { visibility: 'visible' },
      }, firstSymbol?.id);
    }
    if (map.getLayer(buildingDefinition.ids[1])) featureLayers.push(buildingDefinition.ids[1]);

    if (config.cadastre?.endpoint) {
      const cadastre = config.cadastre;
      map.addSource('yvy-cadastral', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        attribution: cadastre.attribution || '',
      });
      map.addLayer({
        id: OVERLAYS.parcels.id, type: 'line', source: 'yvy-cadastral',
        paint: { 'line-color': '#e5bd83', 'line-width': ['interpolate', ['linear'], ['zoom'], cadastre.minZoom ?? 13, 0.55, 17, 1.25], 'line-opacity': 0.82 },
        layout: { visibility: 'visible' }, minzoom: cadastre.minZoom ?? 13,
      });
      available.add('parcels');
      featureLayers.push(OVERLAYS.parcels.id);
      parcelSourceReady = true;
      refreshParcels();
    } else {
      onCadastreStatus?.('idle');
    }

    map.addSource('yvy-power', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
      attribution: config.power?.attribution || '© OpenStreetMap contributors',
    });
    const firstSymbol = (style.layers || []).find((layer) => layer.type === 'symbol');
    map.addLayer({
      id: 'yvy-power-areas', type: 'fill', source: 'yvy-power',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': '#b58c54', 'fill-opacity': 0.2, 'fill-outline-color': '#d8b77e' },
    }, firstSymbol?.id);
    map.addLayer({
      id: 'yvy-power-lines', type: 'line', source: 'yvy-power',
      filter: ['==', ['geometry-type'], 'LineString'],
      paint: { 'line-color': '#d8b77e', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 2.4], 'line-opacity': 0.9 },
    }, firstSymbol?.id);
    map.addLayer({
      id: 'yvy-power-points', type: 'circle', source: 'yvy-power',
      filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 16, 5], 'circle-color': '#e4c18a', 'circle-stroke-color': '#1b2226', 'circle-stroke-width': 1.2 },
    }, firstSymbol?.id);
    available.add('power');
    featureLayers.push('yvy-power-areas', 'yvy-power-lines', 'yvy-power-points');
    powerSourceReady = true;
    for (const id of OVERLAYS.power.ids) map.setLayoutProperty(id, 'visibility', powerVisible ? 'visible' : 'none');
    if (powerVisible) refreshPower();
    map.on('moveend', () => {
      window.clearTimeout(parcelTimer);
      parcelTimer = window.setTimeout(refreshParcels, 250);
      if (powerVisible) {
        window.clearTimeout(powerTimer);
        powerTimer = window.setTimeout(refreshPower, 650);
      }
    });

    map.on('click', (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: featureLayers.filter((id) => map.getLayer(id)) });
      const feature = hits[0];
      if (!feature) return;
      const props = feature.properties || {};
      if (feature.layer.id.startsWith('yvy-power-')) {
        const title = props.name || 'Infraestructura eléctrica · ' + (props.power || 'elemento');
        const details = Object.entries(props)
          .filter(([key, value]) => value !== null && value !== '' && key !== 'name')
          .slice(0, 7);
        onFeature?.({ title, details, coordinates: event.lngLat, sourceLabel: config.power?.sourceLabel || 'OpenStreetMap · infraestructura mapeada' });
        return;
      }
      if (feature.layer.id === OVERLAYS.parcels.id) {
        onFeature?.({
          title: 'Parcela catastral urbana',
          details: cadastralDetails(props, config.cadastre?.detailFields),
          coordinates: event.lngLat,
          sourceLabel: config.cadastre?.sourceLabel || 'Catastro provincial',
        });
        return;
      }
      if (feature.layer.id === OVERLAYS.buildings.ids[2] || feature.layer.id === OVERLAYS.buildings.ids[3]) {
        const googleHeight = Number(props.google_height_m_2023);
        const googleSupported = Number.isFinite(googleHeight) && googleHeight > 0 && Number(props.google_presence_p50_2023) >= 0.5;
        const vertical = googleSupported
          ? { kind: 'google-temporal-estimate', label: 'Google Open Buildings · estimación 2023: ' + googleHeight.toFixed(1) + ' m', base: 0 }
          : classifyOvertureVerticalEvidence(props).kind === 'illustrative'
            ? { kind: 'no-vertical-evidence', label: 'Sin evidencia vertical suficiente · se muestra solo la huella', base: 0 }
            : classifyOvertureVerticalEvidence(props);
        const floors = Number(props.num_floors);
        const hasFloors = Number.isFinite(floors) && floors > 0;
        const sourceLabel = googleSupported
          ? 'Google Open Buildings 2.5D Temporal · estimación raster 2023 sobre huella Overture'
          : vertical.kind === 'source-height'
            ? 'Overture Maps · atributo vertical de fuente'
            : 'Overture Maps · huella sin evidencia vertical suficiente';
        const details = [
          ['Geometría', 'Overture Maps Buildings'],
          ['Altura representada', vertical.label],
          ...(googleSupported ? [['Presencia Google p50', Number(props.google_presence_p50_2023).toFixed(3)], ['Píxeles válidos', props.google_height_valid_pixels_2023 ?? 'No informado'], ['Época', '2023 · altura relativa al terreno']] : []),
          ['Niveles informados', hasFloors ? floors : 'No informado'],
          ['Altura base', vertical.base > 0 ? vertical.base + ' m' : 'No informada'],
        ];
        const title = props.name || props['name:es'] || 'Edificio · Overture';
        onFeature?.({ title: String(title), details, coordinates: event.lngLat, sourceLabel });
        return;
      }
      if (feature.layer.id === OVERLAYS.buildings.ids[0] || feature.layer.id === OVERLAYS.buildings.ids[1]) {
        const levels = Number(props['building:levels'] ?? props.levels);
        const modeled = feature.layer.id === OVERLAYS.buildings.ids[1];
        const details = modeled
          ? [['Tipo', props.building || props.type || 'Edificio'], ['Altura representada', Number.isFinite(levels) && levels > 0 ? levels + ' niveles × 3,2 m' : '1 planta ilustrativa · 3,2 m'], ['Evidencia', 'Volumen estimado · no medido']]
          : Object.entries(props)
            .filter(([key, value]) => value !== null && value !== '' && ['render_height', 'render_min_height', 'height', 'building:levels', 'levels', 'building', 'building:use'].includes(key))
            .slice(0, 6);
        const title = props.name || props['name:es'] || (props.building ? 'Edificio · ' + props.building : 'Edificio');
        onFeature?.({
          title: String(title), details, coordinates: event.lngLat,
          sourceLabel: modeled ? 'OpenStreetMap · volumetría estimada' : 'OpenStreetMap · altura cartográfica',
        });
        return;
      }
      const title = props.name || props['name:es'] || props.class || props.type || 'Elemento urbano';
      const details = Object.entries(props).filter(([key, value]) => value !== null && value !== '' && !['name', 'name:es'].includes(key)).slice(0, 5);
      onFeature?.({ title: String(title), details, coordinates: event.lngLat, sourceLabel: 'Cartografía base · OpenStreetMap' });
    });
    map.on('mousemove', (event) => {
      const hits = map.queryRenderedFeatures(event.point, { layers: featureLayers.filter((id) => map.getLayer(id)) });
      map.getCanvas().style.cursor = hits.length ? 'pointer' : '';
    });
  });

  map.setOverlayVisible = (key, visible) => {
    const definition = OVERLAYS[key];
    const ids = definition?.ids || (definition?.id ? [definition.id] : []);
    for (const id of ids) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    }
    if (key === 'power') {
      powerVisible = visible;
      if (visible) refreshPower();
      else {
        powerRequest?.abort();
        powerRequest = null;
        lastPowerBounds = '';
        map.getSource('yvy-power')?.setData({ type: 'FeatureCollection', features: [] });
        onPowerStatus?.('idle');
      }
    }
  };
  map.hasOverlay = (key) => available.has(key);
  return map;
}
