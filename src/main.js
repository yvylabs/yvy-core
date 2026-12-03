import './style.css';
import { municipality } from './config/municipality.js';
import { createCityMap } from './map.js';

const $ = (selector) => document.querySelector(selector);
$('#municipality-label').textContent = municipality.name.toUpperCase() + ' · ' + municipality.province.toUpperCase();
$('#city-title').textContent = municipality.name;
$('#city-subtitle').textContent = municipality.province + ', ' + municipality.country;

let toastTimer;
function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove('visible'), 2800);
}

const map = createCityMap('map', municipality, (feature) => {
  const lines = feature.details.map(([key, value]) => '<div class="feature-row"><span>' + escapeHtml(key.replaceAll('_', ' ')) + '</span><b>' + escapeHtml(String(value)) + '</b></div>').join('');
  new (window.maplibregl?.Popup || Object)(/* popup is created through map below */);
  const content = document.createElement('div');
  content.className = 'feature-popup';
  content.innerHTML = '<strong>' + escapeHtml(feature.title) + '</strong>' + lines + '<small>Cartografía base · OpenStreetMap</small>';
  new maplibreglPopup(map, content, feature.coordinates);
});

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}
function maplibreglPopup(mapInstance, content, coordinates) {
  // Use the popup class exposed by the imported map module through the map instance.
  const popup = document.createElement('div');
  popup.className = 'maplibregl-popup-content';
  popup.append(content);
  const shell = document.createElement('div');
  shell.className = 'maplibregl-popup maplibregl-popup-anchor-bottom';
  shell.append(popup);
  const close = document.createElement('button');
  close.className = 'maplibregl-popup-close-button';
  close.type = 'button'; close.textContent = '×';
  close.addEventListener('click', () => shell.remove());
  popup.prepend(close);
  const point = mapInstance.project(coordinates);
  shell.style.position = 'absolute';
  shell.style.left = point.x + 'px';
  shell.style.top = point.y + 'px';
  shell.style.transform = 'translate(-50%, -100%)';
  $('#map').append(shell);
  mapInstance.once('move', () => shell.remove());
}

$('#zoom-in').addEventListener('click', () => map.zoomIn({ duration: 250 }));
$('#zoom-out').addEventListener('click', () => map.zoomOut({ duration: 250 }));
$('#north-reset').addEventListener('click', () => map.easeTo({ bearing: 0, pitch: municipality.pitch, duration: 500 }));
$('#view-reset').addEventListener('click', () => map.flyTo({ center: municipality.center, zoom: municipality.zoom, pitch: municipality.pitch, bearing: municipality.bearing, duration: 900 }));

for (const [key, selector] of [['buildings', '#buildings-toggle'], ['parks', '#parks-toggle'], ['water', '#water-toggle'], ['rail', '#rail-toggle']]) {
  const input = $(selector);
  input.addEventListener('change', () => map.setOverlayVisible(key, input.checked));
  map.once('load', () => {
    if (!map.hasOverlay(key)) {
      input.checked = false;
      input.disabled = true;
      input.closest('.layer-row').classList.add('unavailable');
      input.closest('.layer-row').title = 'Esta capa no está disponible en la cartografía base actual.';
    }
  });
}

$('#about-open').addEventListener('click', () => { $('#about-modal').hidden = false; });
$('#about-close').addEventListener('click', () => { $('#about-modal').hidden = true; });
$('#about-modal').addEventListener('click', (event) => { if (event.target.id === 'about-modal') $('#about-modal').hidden = true; });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') $('#about-modal').hidden = true; });
