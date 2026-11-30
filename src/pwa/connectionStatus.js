export function initConnectionStatus() {
  const badge = document.getElementById('connection-status');
  const text = badge.querySelector('.connection-status-text');
  const paint = () => {
    const message = navigator.onLine ? 'Conexión disponible' : 'Sin internet · trabajando con datos guardados';
    text.textContent = message;
    badge.title = message;
    badge.dataset.offline = String(!navigator.onLine);
  };
  window.addEventListener('online', paint);
  window.addEventListener('offline', paint);
  paint();
}
