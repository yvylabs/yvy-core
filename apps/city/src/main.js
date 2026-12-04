import './style.css';
import * as maplibregl from 'maplibre-gl';
import { municipality } from './config/municipality.js';
import { createCityMap } from './map.js';
import { loadNearestWeather } from './data/weather.js';

const $ = (selector) => document.querySelector(selector);
$('#municipality-label').textContent = municipality.name.toUpperCase() + ' · ' + municipality.province.toUpperCase();
$('#city-title').textContent = municipality.name;
$('#city-subtitle').textContent = municipality.province + ', ' + municipality.country;

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

const map = createCityMap('map', municipality, (feature) => {
  const lines = feature.details.map(([key, value]) => '<div class="feature-row"><span>' + escapeHtml(key.replaceAll('_', ' ')) + '</span><b>' + escapeHtml(String(value)) + '</b></div>').join('');
  const html = '<div class="feature-popup"><strong>' + escapeHtml(feature.title) + '</strong>' + lines + '<small>' + escapeHtml(feature.sourceLabel || 'Cartografía base · OpenStreetMap') + '</small></div>';
  new maplibregl.Popup({ closeButton: true, closeOnClick: true, maxWidth: '280px' })
    .setLngLat(feature.coordinates)
    .setHTML(html)
    .addTo(map);
}, (status) => {
  const element = $('#cadastre-status');
  const labels = {
    connected: 'CONECTADO',
    loading: 'CONSULTANDO',
    empty: 'SIN PARCELAS',
    zoom: 'ACERCAR · Z13+',
    error: 'NO DISPONIBLE',
    idle: 'SIN CONSULTA',
  };
  element.textContent = labels[status] || 'NO DISPONIBLE';
  element.classList.toggle('pending', status !== 'connected');
}, (status) => {
  const element = $('#power-status');
  const labels = {
    connected: 'CONECTADO',
    loading: 'CONSULTANDO',
    empty: 'SIN ELEMENTOS',
    zoom: 'ACERCAR · Z12+',
    error: 'NO DISPONIBLE',
    idle: 'DESACTIVADA',
  };
  element.textContent = labels[status] || 'NO DISPONIBLE';
  element.classList.toggle('pending', status !== 'connected');
}, (status) => {
  const element = $('#base-status');
  element.textContent = status === 'connected' ? 'ESTILO CARGADO' : 'NO DISPONIBLE';
  element.classList.toggle('pending', status !== 'connected');
}, (status) => {
  const element = $('#overture-status');
  const labels = {
    configured: 'ASSET LOCAL',
    connected: 'DATOS CARGADOS',
    error: 'ERROR DE FUENTE',
    unconfigured: 'SIN ASSET',
  };
  element.textContent = labels[status] || 'NO DISPONIBLE';
  element.classList.toggle('pending', status !== 'connected');
}, (status) => {
  const element = $('#ghsl-status');
  const labels = { configured: 'ASSET LOCAL', connected: 'DISPONIBLE', error: 'ERROR DE FUENTE' };
  element.textContent = labels[status] || 'NO DISPONIBLE';
  element.classList.toggle('pending', status !== 'connected');
});

$('#scene-reset').addEventListener('click', () => map.flyTo({ center: municipality.center, zoom: municipality.zoom, pitch: municipality.pitch, bearing: municipality.bearing, duration: 1100 }));
$('#zoom-in').addEventListener('click', () => map.zoomIn({ duration: 250 }));
$('#zoom-out').addEventListener('click', () => map.zoomOut({ duration: 250 }));
$('#north-reset').addEventListener('click', () => map.easeTo({ bearing: 0, pitch: municipality.pitch, duration: 500 }));
$('#view-reset').addEventListener('click', () => map.flyTo({ center: municipality.center, zoom: municipality.zoom, pitch: municipality.pitch, bearing: municipality.bearing, duration: 900 }));

for (const [key, selector] of [['parcels', '#parcels-toggle'], ['ghsl', '#ghsl-toggle'], ['buildings', '#buildings-toggle'], ['parks', '#parks-toggle'], ['water', '#water-toggle'], ['rail', '#rail-toggle'], ['power', '#power-toggle']]) {
  const input = $(selector);
  input.addEventListener('change', () => {
    map.setOverlayVisible(key, input.checked);
    if (key === 'ghsl') $('#ghsl-legend').hidden = !input.checked;
  });
  map.once('load', () => {
    if (!map.hasOverlay(key)) {
      input.checked = false;
      input.disabled = true;
      input.closest('.layer-row').classList.add('unavailable');
      input.closest('.layer-row').title = 'Esta capa no está disponible en la cartografía base actual.';
      if (key === 'ghsl') $('#ghsl-legend').hidden = true;
      return;
    }
    map.setOverlayVisible(key, input.checked);
    if (key === 'ghsl') $('#ghsl-legend').hidden = !input.checked;
  });
}

const weatherContainer = $('#weather-content');
const weatherStatus = $('#weather-status');
const weatherRefresh = $('#weather-refresh');
async function refreshWeather() {
  weatherRefresh.disabled = true;
  weatherRefresh.classList.add('loading');
  await loadNearestWeather({ center: municipality.center, container: weatherContainer, status: weatherStatus });
  weatherRefresh.disabled = false;
  weatherRefresh.classList.remove('loading');
}
weatherRefresh.addEventListener('click', refreshWeather);
// Weather is opt-in; the initial scene makes no external data requests.

const aboutModal = $('#about-modal');
const aboutOpen = $('#about-open');
const aboutClose = $('#about-close');
function openAbout() {
  aboutModal.hidden = false;
  aboutClose.focus();
}
function closeAbout() {
  aboutModal.hidden = true;
  aboutOpen.focus();
}
aboutOpen.addEventListener('click', openAbout);
aboutClose.addEventListener('click', closeAbout);
aboutModal.addEventListener('click', (event) => {
  if (event.target === aboutModal) closeAbout();
});
document.addEventListener('keydown', (event) => {
  if (aboutModal.hidden) return;
  if (event.key === 'Escape') {
    closeAbout();
    return;
  }
  if (event.key === 'Tab') {
    const focusable = [...aboutModal.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});
