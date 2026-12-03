const WEATHER_URL = 'https://ws.smn.gob.ar/map_items/weather';
const MAX_STATION_DISTANCE_KM = 100;

function distanceKm(a, b) {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const [lonA, latA] = a.map(toRadians);
  const [lonB, latB] = b.map(toRadians);
  const latitudeDelta = latB - latA;
  const longitudeDelta = lonB - lonA;
  const value = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latA) * Math.cos(latB) * Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function formatObservationTime(value) {
  if (value === null || value === undefined || value === '' || value === 0 || value === '0') return '';
  const numeric = Number(value);
  const date = Number.isFinite(numeric)
    ? new Date(numeric > 1e12 ? numeric : numeric * 1000)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Argentina/Salta',
  }).format(date);
}

function selectNearestStation(stations, center) {
  return stations
    .map((station) => {
      const latitude = numberOrNull(station.lat);
      const longitude = numberOrNull(station.lon);
      if (latitude === null || longitude === null || !station.weather) return null;
      return { ...station, distanceKm: distanceKm(center, [longitude, latitude]) };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceKm - b.distanceKm)[0] || null;
}

function renderWeather(container, station) {
  const weather = station.weather || {};
  const temperature = numberOrNull(weather.temp);
  const humidity = numberOrNull(weather.humidity);
  const wind = numberOrNull(weather.wind_speed);
  const temperatureText = temperature === null ? '—' : Math.round(temperature) + '°';
  const description = weather.description || 'Observación disponible';
  const observationTime = formatObservationTime(station.updated);
  container.innerHTML = `
    <div class="weather-main">
      <div class="weather-temperature">${temperatureText}</div>
      <div class="weather-condition">
        <strong>${escapeHtml(description)}</strong>
        <span>${escapeHtml(station.name || 'Estación SMN')} · ${Math.round(station.distanceKm)} km</span>
      </div>
    </div>
    <div class="weather-metrics">
      <span>HUMEDAD <b>${humidity === null ? '—' : Math.round(humidity) + '%'}</b></span>
      <span>VIENTO <b>${wind === null ? '—' : Math.round(wind) + ' km/h'}</b></span>
      <span>DIRECCIÓN <b>${escapeHtml(weather.wing_deg || '—')}</b></span>
    </div>
    ${observationTime ? `<div class="weather-updated">REPORTE · ${escapeHtml(observationTime)}</div>` : ''}
  `;
}

export async function loadNearestWeather({ center, container, status }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(WEATHER_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('SMN HTTP ' + response.status);
    const stations = await response.json();
    if (!Array.isArray(stations)) throw new Error('Formato de respuesta inesperado');

    const station = selectNearestStation(stations, center);
    if (!station || station.distanceKm > MAX_STATION_DISTANCE_KM) {
      throw new Error('No hay una estación oficial dentro de ' + MAX_STATION_DISTANCE_KM + ' km');
    }

    renderWeather(container, station);
    status.textContent = 'CONECTADO';
    status.classList.remove('pending');
    return station;
  } catch (error) {
    container.innerHTML = '<div class="weather-unavailable">No hay una observación meteorológica disponible para esta zona en este momento.</div>';
    status.textContent = 'NO DISPONIBLE';
    status.classList.add('pending');
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
