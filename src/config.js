// Única URL por defecto; en el servidor local (puerto 8080) usa el backend integrado si Railway no está activo.
export const API_BASE = globalThis.location?.port === '8080'
  ? globalThis.location.origin
  : 'https://aquapaz-api-production.up.railway.app';
