import './style.css';
import { municipality } from './config/municipality.js';
import { createCityMap } from './map.js';

const $ = (selector) => document.querySelector(selector);

$('#municipality-label').textContent = `${municipality.name.toUpperCase()} · ${municipality.province.toUpperCase()}`;
$('#city-title').textContent = municipality.name;
$('#city-subtitle').textContent = `${municipality.province}, ${municipality.country}`;

const map = createCityMap('map', municipality);
const toast = (message) => {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('visible');
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => node.classList.remove('visible'), 2600);
};

$('#zoom-in').addEventListener('click', () => map.zoomIn({ duration: 250 }));
$('#zoom-out').addEventListener('click', () => map.zoomOut({ duration: 250 }));
$('#north-reset').addEventListener('click', () => map.easeTo({ bearing: 0, pitch: 0, duration: 500 }));
$('#view-reset').addEventListener('click', () => map.flyTo({
  center: municipality.center,
  zoom: municipality.zoom,
  pitch: municipality.pitch,
  bearing: municipality.bearing,
  duration: 900,
}));

const buildingsToggle = $('#buildings-toggle');
const view3dButton = $('#view-3d');
const viewState = $('#view-state');

function setBuildingsVisible(visible) {
  map.setBuildingsVisible(visible);
  buildingsToggle.checked = visible;
  view3dButton.setAttribute('aria-pressed', String(visible));
  viewState.textContent = visible ? 'ON' : 'OFF';
}
buildingsToggle.addEventListener('change', (event) => setBuildingsVisible(event.target.checked));
view3dButton.addEventListener('click', () => setBuildingsVisible(!buildingsToggle.checked));

map.on('load', () => {
  if (!map.hasBuildingLayer()) {
    buildingsToggle.disabled = true;
    view3dButton.disabled = true;
    toast('El estilo base no ofrece edificios 3D en esta zona.');
  }
});
