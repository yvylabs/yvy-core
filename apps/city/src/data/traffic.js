const ROAD_CLASSES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);

function linePaths(feature) {
  const geometry = feature.geometry;
  if (!geometry) return [];
  if (geometry.type === 'LineString') return [geometry.coordinates];
  if (geometry.type === 'MultiLineString') return geometry.coordinates;
  return [];
}

function distanceMeters(a, b) {
  const rad = Math.PI / 180;
  const lat1 = a[1] * rad, lat2 = b[1] * rad;
  const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

function preparePath(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const cumulative = [0];
  for (let i = 1; i < coordinates.length; i++) {
    cumulative.push(cumulative[i - 1] + distanceMeters(coordinates[i - 1], coordinates[i]));
  }
  const length = cumulative[cumulative.length - 1];
  return length > 80 ? { coordinates, cumulative, length } : null;
}

function pointAt(path, distance) {
  const target = ((distance % path.length) + path.length) % path.length;
  let low = 1, high = path.cumulative.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (path.cumulative[mid] < target) low = mid + 1;
    else high = mid;
  }
  const end = low, start = end - 1;
  const span = path.cumulative[end] - path.cumulative[start] || 1;
  const t = (target - path.cumulative[start]) / span;
  const a = path.coordinates[start], b = path.coordinates[end];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * Illustrative traffic, not live vehicle telemetry.
 * Vehicles move along real road geometries currently loaded from the basemap.
 */
export function addIllustrativeTraffic(map, sourceId, sourceLayer) {
  const sourceKey = 'yvy-illustrative-traffic';
  const layerKey = 'yvy-illustrative-traffic-points';
  if (!sourceId || map.getSource(sourceKey)) return () => {};

  map.addSource(sourceKey, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });
  map.addLayer({
    id: layerKey,
    type: 'circle',
    source: sourceKey,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 1.3, 17, 2.7],
      'circle-color': '#f1bd75',
      'circle-opacity': 0.92,
      'circle-stroke-color': '#382b1e',
      'circle-stroke-width': 0.7,
      'circle-blur': 0.08,
    },
  });

  let paths = [];
  let vehicles = [];
  let frame = 0;
  let lastUpdate = 0;
  let stopped = false;

  const rebuild = () => {
    if (stopped) return;
    const features = map.querySourceFeatures(sourceId, { sourceLayer });
    const seen = new Set();
    const nextPaths = [];
    for (const feature of features) {
      const roadClass = feature.properties?.class || feature.properties?.subclass;
      if (!ROAD_CLASSES.has(roadClass)) continue;
      for (const coordinates of linePaths(feature)) {
        const signature = coordinates.length + ':' + coordinates[0]?.join(',') + ':' + coordinates.at(-1)?.join(',');
        if (seen.has(signature)) continue;
        seen.add(signature);
        const path = preparePath(coordinates);
        if (path) nextPaths.push(path);
      }
    }
    paths = nextPaths;
    vehicles = paths.slice(0, 18).map((path, index) => ({
      path,
      offset: (path.length * ((index * 0.61803398875) % 1)),
      speed: 3.2 + (index % 5) * 1.15,
    }));
    render(0);
  };

  const render = (time) => {
    if (stopped || !vehicles.length) return;
    if (time - lastUpdate >= 80) {
      lastUpdate = time;
      const features = vehicles.map((vehicle, index) => ({
        type: 'Feature',
        properties: { kind: 'illustrative-vehicle', sequence: index + 1 },
        geometry: { type: 'Point', coordinates: pointAt(vehicle.path, vehicle.offset + time / 1000 * vehicle.speed) },
      }));
      map.getSource(sourceKey)?.setData({ type: 'FeatureCollection', features });
    }
    frame = requestAnimationFrame(render);
  };

  map.on('idle', rebuild);
  map.once('remove', () => {
    stopped = true;
    cancelAnimationFrame(frame);
    map.off('idle', rebuild);
  });
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    map.off('idle', rebuild);
  };
}
