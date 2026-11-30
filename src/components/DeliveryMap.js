import { readPosition, locationError } from '../services/geolocationService.js';

const defaultCenter = { latitude: 24.1426, longitude: -110.3128 };
const tileSize = 256;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const deliveryMapTemplate = `<fieldset class="delivery-point">
  <legend>Punto de entrega</legend>
  <p>Arrastra el marcador o toca el mapa para elegir dónde debe llegar la pipa.</p>
  <div class="delivery-map-controls">
    <button type="button" class="btn-secondary" data-locate-delivery>Usar mi ubicación</button>
    <button type="button" class="btn-secondary" data-delivery-zoom="1" aria-label="Acercar mapa">+</button>
    <button type="button" class="btn-secondary" data-delivery-zoom="-1" aria-label="Alejar mapa">−</button>
  </div>
  <div class="delivery-map" role="group" aria-label="Mapa del punto de entrega">
    <div class="delivery-map-tiles" aria-hidden="true"></div>
    <button type="button" class="delivery-marker" aria-label="Marcador de entrega. Usa las flechas para moverlo">
    </button>
    <a class="delivery-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
  </div>
  <p data-delivery-status role="status"></p>
  <input type="hidden" name="latitud"><input type="hidden" name="longitud">
</fieldset>`;

export function initDeliveryMap(form, draft) {
  const map = form.querySelector('.delivery-map');
  const layer = map.querySelector('.delivery-map-tiles');
  const marker = map.querySelector('.delivery-marker');
  const status = form.querySelector('[data-delivery-status]');
  const locate = form.querySelector('[data-locate-delivery]');
  const tiles = new Map();
  let zoom = draft ? 17 : 14;
  let point = draft ? { latitude: draft.latitud, longitude: draft.longitud } : defaultCenter;
  let center = point;
  let gesture;
  let revision = 0;

  function world({ latitude, longitude }) {
    const size = tileSize * 2 ** zoom;
    const radians = clamp(latitude, -85.05112878, 85.05112878) * Math.PI / 180;
    return [(longitude + 180) / 360 * size, (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * size];
  }

  function coordinates(x, y) {
    const size = tileSize * 2 ** zoom;
    return {
      latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * clamp(y, 0, size) / size))) * 180 / Math.PI,
      longitude: clamp(x / size * 360 - 180, -180, 180),
    };
  }

  function origin() {
    const [x, y] = world(center);
    return [x - map.clientWidth / 2, y - map.clientHeight / 2];
  }

  function drawMarker() {
    const [left, top] = origin();
    const [x, y] = world(point);
    marker.style.left = `${x - left}px`;
    marker.style.top = `${y - top}px`;
  }

  function draw() {
    if (!map.clientWidth || !map.clientHeight) return;
    const [left, top] = origin();
    const count = 2 ** zoom;
    const visible = new Set();
    for (let y = Math.max(0, Math.floor(top / tileSize)); y < Math.min(count, Math.ceil((top + map.clientHeight) / tileSize)); y++) {
      for (let x = Math.max(0, Math.floor(left / tileSize)); x < Math.min(count, Math.ceil((left + map.clientWidth) / tileSize)); x++) {
        const key = `${zoom}/${x}/${y}`;
        visible.add(key);
        if (!tiles.has(key)) {
          const tile = document.createElement('img');
          tile.alt = '';
          tile.draggable = false;
          tile.src = `https://tile.openstreetmap.org/${key}.png`;
          tiles.set(key, tile);
          layer.append(tile);
        }
        tiles.get(key).style.transform = `translate(${x * tileSize - left}px, ${y * tileSize - top}px)`;
      }
    }
    for (const [key, tile] of tiles) {
      if (visible.has(key)) continue;
      tile.remove();
      tiles.delete(key);
    }
    drawMarker();
  }

  function select(next, announce = true) {
    revision++;
    point = next;
    form.elements.latitud.value = point.latitude;
    form.elements.longitud.value = point.longitude;
    if (announce) status.textContent = 'Punto de entrega seleccionado.';
    drawMarker();
  }

  map.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('a')) return;
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      marker: marker.contains(event.target), point, center, moved: false,
    };
    event.target.setPointerCapture(event.pointerId);
  });

  map.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
    gesture.moved = true;
    if (gesture.marker) {
      const [x, y] = world(gesture.point);
      const bounds = map.getBoundingClientRect();
      const [left, top] = origin();
      select(coordinates(clamp(x + dx, left + 12, left + bounds.width - 12),
        clamp(y + dy, top + 40, top + bounds.height - 8)), false);
    } else {
      const [x, y] = world(gesture.center);
      center = coordinates(x - dx, y - dy);
      draw();
    }
  });

  map.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.moved && !gesture.marker) {
      const [left, top] = origin();
      const bounds = map.getBoundingClientRect();
      select(coordinates(left + event.clientX - bounds.left, top + event.clientY - bounds.top));
    } else if (gesture.marker) {
      select(point);
    }
    gesture = null;
  });
  map.addEventListener('lostpointercapture', () => { gesture = null; });

  marker.addEventListener('click', event => { if (event.detail === 0) select(point); });
  marker.addEventListener('keydown', event => {
    const offset = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[event.key];
    if (!offset) return;
    event.preventDefault();
    const [x, y] = world(point);
    center = coordinates(x + offset[0], y + offset[1]);
    select(center);
    draw();
  });

  for (const button of form.querySelectorAll('[data-delivery-zoom]')) {
    button.addEventListener('click', () => {
      zoom = clamp(zoom + Number(button.dataset.deliveryZoom), 10, 19);
      draw();
    });
  }

  locate.addEventListener('click', async () => {
    const requestedAt = revision;
    locate.disabled = true;
    status.textContent = 'Buscando tu ubicación…';
    try {
      const position = await readPosition();
      if (revision !== requestedAt) return;
      center = position;
      zoom = 17;
      select(position);
      draw();
    } catch (error) {
      if (revision === requestedAt) status.textContent = locationError(error);
    } finally {
      locate.disabled = false;
    }
  });

  form.addEventListener('reset', () => {
    revision++;
    form.elements.latitud.value = '';
    form.elements.longitud.value = '';
    center = point = defaultCenter;
    zoom = 14;
    status.textContent = '';
    draw();
  });
  if (draft) select(point);
  const resize = new ResizeObserver(draw);
  resize.observe(map);
  return () => resize.disconnect();
}
