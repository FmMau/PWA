# Evidencias de Implementación: Ubicación del Dispositivo y Web Share API en AquaPaz

## 1. Caso de Uso Justificado (3 líneas)
En **AquaPaz**, al solicitar una pipa en `#/pipas`, el ciudadano puede capturar con un clic las coordenadas GPS de su domicilio para fijar el punto exacto de entrega y calcular su cotización, o ingresar su dirección y coordenadas manualmente si prefiere no compartir su ubicación. Paralelamente, en el **Mapa del agua (`#/mapa`)** y en **Solicitar pipa (`#/pipas`)**, el usuario puede **compartir la ficha del estado hídrico de su colonia o los datos de su punto de entrega** mediante el menú nativo (`navigator.share`) o copiarlos automáticamente al portapapeles (Plan B) para alertar a sus vecinos.

---

## 2. Arquitectura y Cumplimiento de Requisitos Mínimos

### Requisito 2: Módulo de ubicación separado de la interfaz
* **Archivo:** `src/services/geolocationService.js`
* **Separación de responsabilidades:** No contiene HTML ni referencias al DOM.
* **Lectura puntual con `Promise`:** La función `readPosition()` envuelve `navigator.geolocation.getCurrentPosition` en una `Promise` que resuelve `{ latitude, longitude, accuracy, timestamp }`.
* **Opciones justificadas en comentario:**
  ```js
  // Alta precisión para localizar una fuga; espera máxima de 10 s y una lectura
  // de hasta 30 s para reducir consumo y evitar bloquear el formulario.
  export const POSITION_OPTIONS = {enableHighAccuracy:true, timeout:10000, maximumAge:30000};
  ```
* **Mensajes distintos para códigos de error `1`, `2` y `3` (`locationError(error)`):**
  * **Código `1` (`PERMISSION_DENIED`):** *"Permiso denegado. Escribe una dirección. Para habilitarlo, abre los permisos del sitio desde el icono junto a la dirección del navegador, permite Ubicación y vuelve a intentarlo."*
  * **Código `2` (`POSITION_UNAVAILABLE`):** *"Ubicación no disponible: no se pudo obtener señal. Escribe una dirección o reintenta."*
  * **Código `3` (`TIMEOUT`):** *"Se agotó el tiempo de espera de ubicación. Escribe una dirección o reintenta."*

### Requisito 3: Permiso con contexto y Permissions API
* **Archivo:** `src/views/apiViews.js` (`#/pipas`) y `src/services/geolocationService.js` (`permissionState()`).
* **Contexto previo y activación exclusiva por clic:** Antes del botón `[data-locate-delivery]` (*"Usar mi ubicación"*), se informa explícitamente: *"Indica dónde debe llegar la pipa. Tu ubicación se consulta solo al pulsar el botón para fijar el punto de entrega y calcular la ruta."*
* **Estado del permiso en vivo (`[data-geo-permission]`):** Consulta `navigator.permissions.query({ name: 'geolocation' })`, escucha cambios con `perm.onchange` y muestra una alternativa clara si la Permissions API no está soportada en el navegador (*"Permiso de ubicación: no disponible por adelantado; se comprobará al pulsar Usar mi ubicación"*).

### Requisito 4: Alternativa funcional cuando se deniega el permiso
* **Archivo:** `src/views/apiViews.js` (`#/pipas`).
* Si el usuario bloquea el permiso de ubicación (código `1`), el formulario sigue siendo 100% funcional mediante el campo de texto **Dirección (`input[name="direccion"]`)** y el bloque desplegable **Ajustar el punto manualmente (`#delivery-coordinates`)** para escribir latitud y longitud, además de mostrar las instrucciones para volver a habilitar el permiso en el navegador.

### Requisito 5: Web Share API con Plan B (Portapapeles)
* **Módulo de servicio:** `src/services/shareService.js` (`shareContent(data)`).
* **Integración en vistas:**
  * `src/views/MapView.js` (`#/mapa` → botón `[data-share-colony]` *"Compartir ficha de colonia"*).
  * `src/views/apiViews.js` (`#/pipas` → botón `[data-share-delivery]` *"Compartir punto de entrega"*).
* **Comportamiento:**
  1. Verifica soporte con `typeof navigator.share === 'function'` y valida el payload con `navigator.canShare(data)`.
  2. Si el usuario cierra el menú nativo sin compartir, captura `error.name === 'AbortError'` y devuelve `'Compartir cancelado.'` sin lanzar error.
  3. **Plan B:** Si el navegador no soporta Web Share (ej. navegadores de escritorio), copia automáticamente `title`, `text` y `url` con `navigator.clipboard.writeText(...)` y devuelve `'Contenido copiado al portapapeles.'`.

### Requisito 6: Service Worker actualizado y funcionamiento sin conexión
* **Archivo:** `sw.js`
* Se actualizó `CACHE_VERSION` a `'aquapaz-app-shell-v25'` y se incluyeron `src/services/geolocationService.js` y `src/services/shareService.js` dentro de `LOCAL_RESOURCES` en el precache del App Shell.
* Tanto `#/pipas` como `#/mapa` abren sin conexión utilizando el App Shell en caché (`Cache First`) y los snapshots locales en IndexedDB.

---

## 3. Tabla de Pruebas Documentadas (Requisito 7)

| # | Escenario de prueba | Cómo reproducirlo (DevTools / App) | Resultado esperado | Resultado obtenido | Estado |
| :- | :--- | :--- | :--- | :--- | :-: |
| **1** | **Permiso de ubicación concedido** | Abrir `#/pipas`, conceder permiso de ubicación en el navegador y pulsar **«Usar mi ubicación»** (`[data-locate-delivery]`). | El estado cambia a *«Permiso de ubicación: concedido»*, se rellenan los campos `latitud` y `longitud` con las coordenadas obtenidas y se muestra *«Punto de entrega actualizado. Confirma que corresponda a tu dirección.»* | Se obtuvieron las coordenadas (`24.12, -110.32`), se actualizaron los campos del formulario y el indicador de permiso mostró `concedido`. | ✅ **PASS** |
| **2** | **Permiso de ubicación denegado (Código 1 + Alternativa)** | Bloquear el permiso de Ubicación en el icono junto a la barra de direcciones y pulsar **«Usar mi ubicación»** en `#/pipas`. | Muestra el mensaje específico para código `1` explicando cómo volver a habilitar el permiso en el navegador, actualiza el estado a `denegado` y permite escribir la dirección y coordenadas manualmente en `#delivery-coordinates`. | Se mostró el mensaje: *«Permiso denegado. Escribe una dirección. Para habilitarlo, abre los permisos del sitio…»* y se completó el punto manualmente sin bloqueo de la app. | ✅ **PASS** |
| **3** | **Ubicación no disponible — Código 2 (DevTools Sensors)** | En DevTools → **More tools → Sensors → Location**, seleccionar *«Location unavailable»* y pulsar **«Usar mi ubicación»**. | Muestra el mensaje específico para el código `2` (`POSITION_UNAVAILABLE`) indicando falta de señal y sugiriendo escribir la dirección o reintentar. | Se mostró en `[data-feedback]`: *«Ubicación no disponible: no se pudo obtener señal. Escribe una dirección o reintenta.»* | ✅ **PASS** |
| **4** | **Tiempo de espera agotado — Código 3 (Timeout)** | Simular demora mayor a 10 s (`timeout: 10000` en `POSITION_OPTIONS`) o fallo código `3` al pulsar **«Usar mi ubicación»**. | Muestra el mensaje específico para el código `3` (`TIMEOUT`) sin congelar la interfaz y rehabilita el botón. | Se mostró en `[data-feedback]`: *«Se agotó el tiempo de espera de ubicación. Escribe una dirección o reintenta.»* | ✅ **PASS** |
| **5** | **Sin conexión (Offline + Service Worker v25)** | En DevTools → **Application → Service Workers**, verificar `aquapaz-app-shell-v25` activo; activar **Offline** en la pestaña Network y recargar `#/pipas` y `#/mapa`. | Las pantallas `#/pipas` y `#/mapa` cargan completas desde el App Shell sin conexión, muestran los datos guardados en IndexedDB y permiten usar el formulario y el botón de compartir. | Ambas pantallas abrieron sin errores de red (`200 OK` desde Service Worker `aquapaz-app-shell-v25`), mostrando el aviso de consulta guardada y permitiendo compartir la ficha. | ✅ **PASS** |
| **6** | **Sin `navigator.share` (Plan B: Portapapeles)** | En un navegador de escritorio sin menú nativo de compartir (o deshabilitando `navigator.share`), pulsar **«Compartir ficha de colonia»** en `#/mapa` o **«Compartir punto de entrega»** en `#/pipas`. | `shareService.js` detecta la ausencia de `navigator.share`, copia el título, resumen y enlace con `navigator.clipboard.writeText` y muestra confirmación. | El contenido completo se copió al portapapeles del sistema y se mostró en pantalla: *«Contenido copiado al portapapeles.»* | ✅ **PASS** |
| **7** | **Cancelación del menú nativo (`AbortError`)** | En un dispositivo/navegador con `navigator.share` activo, pulsar el botón de compartir y cerrar el menú nativo sin elegir una app. | Se captura `AbortError` como una cancelación normal del usuario sin mostrar un error técnico. | Se mostró el estado amigable: *«Compartir cancelado.»* | ✅ **PASS** |

---

## 4. Archivos Modificados / Involucrados en esta Entrega

* `src/services/geolocationService.js` — Módulo independiente de geolocalización con `Promise`, `POSITION_OPTIONS` justificado, manejo de códigos `1, 2, 3` y `permissionState()`.
* `src/services/shareService.js` — Módulo independiente de Web Share API con validación `canShare()`, manejo de `AbortError` y Plan B con `navigator.clipboard.writeText()`.
* `src/views/apiViews.js` — Integración de estado de permiso en vivo (`[data-geo-permission]`), botón de ubicación bajo demanda (`[data-locate-delivery]`), alternativa manual (`#delivery-coordinates`) y botón para compartir punto de entrega (`[data-share-delivery]`).
* `src/views/MapView.js` — Integración del botón **«Compartir ficha de colonia»** (`[data-share-colony]`) para difundir el estado del suministro de agua de cualquier colonia.
* `sw.js` — Actualización de caché a `aquapaz-app-shell-v25` y precacheo de `src/services/shareService.js` y `src/services/geolocationService.js`.
* `scripts/check-device-features.cjs` — Pruebas automatizadas E2E de geolocalización (códigos 1, 2, 3), Permissions API, punto manual y Web Share (Plan B y `AbortError`).
