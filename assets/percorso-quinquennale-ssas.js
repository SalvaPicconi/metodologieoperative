import { avviaMontagna } from './percorso-quinquennale-classe.js';

const map = document.querySelector('#mappa-visiva');
const mapDialog = document.querySelector('.road-map-dialog');
const openMap = document.querySelector('[data-open-map]');
const zoomViewport = mapDialog.querySelector('.road-zoom-viewport');
const zoomIn = mapDialog.querySelector('[data-zoom-in]');
const zoomOut = mapDialog.querySelector('[data-zoom-out]');
const zoomFit = mapDialog.querySelector('[data-zoom-fit]');
const zoomLevel = mapDialog.querySelector('[data-zoom-level]');
const scales = [1, 1.35, 1.75, 2.25, 2.75];
let zoomIndex = 0;

if (typeof mapDialog.showModal === 'function') {
  const enlargedMap = map.cloneNode(true);
  enlargedMap.removeAttribute('id');
  zoomViewport.append(enlargedMap);

  function updateZoom(index, openAtBase = false) {
    const centerX = (zoomViewport.scrollLeft + zoomViewport.clientWidth / 2) / enlargedMap.offsetWidth;
    const centerY = (zoomViewport.scrollTop + zoomViewport.clientHeight / 2) / enlargedMap.offsetHeight;
    zoomIndex = index;
    const scale = scales[zoomIndex];
    const fitWidth = Math.min(zoomViewport.clientWidth, zoomViewport.clientHeight * 780 / 1010);
    enlargedMap.style.setProperty('--zoom-width', `${Math.floor(fitWidth * scale)}px`);
    zoomLevel.value = `${Math.round(scale * 100)}%`;
    zoomIn.disabled = zoomIndex === scales.length - 1;
    zoomOut.disabled = zoomFit.disabled = zoomIndex === 0;
    zoomViewport.scrollLeft = enlargedMap.offsetWidth * (openAtBase ? 0.5 : centerX) - zoomViewport.clientWidth / 2;
    zoomViewport.scrollTop = openAtBase
      ? enlargedMap.offsetHeight
      : enlargedMap.offsetHeight * centerY - zoomViewport.clientHeight / 2;
  }

  openMap.hidden = false;
  openMap.addEventListener('click', () => {
    mapDialog.showModal();
    updateZoom(2, true);
  });
  mapDialog.querySelector('[data-close-map]').addEventListener('click', () => mapDialog.close());
  zoomIn.addEventListener('click', () => updateZoom(zoomIndex + 1));
  zoomOut.addEventListener('click', () => updateZoom(zoomIndex - 1));
  zoomFit.addEventListener('click', () => updateZoom(0));
  window.addEventListener('resize', () => {
    if (mapDialog.open) updateZoom(zoomIndex);
  });
  enlargedMap.addEventListener('click', event => {
    if (event.target.closest('a')) mapDialog.close();
  });
}

avviaMontagna();
