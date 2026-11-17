# Evidencias: Ubicación del dispositivo y función de compartir en AquaPaz

## 1. Caso de uso justificado (3 líneas)
Al solicitar una pipa en la sección de Pipas (#/pipas), el usuario puede obtener con un clic las coordenadas GPS de su domicilio para indicar el punto de entrega y cotizar el viaje, o bien escribir su dirección y coordenadas manualmente si prefiere no dar el permiso.
Además, desde el Mapa del agua (#/mapa) y desde el formulario de Pipas (#/pipas), se puede compartir la ficha del estado del suministro de una colonia o los datos del punto de entrega para avisar a otros vecinos o al operador.
Si el navegador no cuenta con el menú nativo de compartir, la aplicación copia la información automáticamente al portapapeles como alternativa.

## 2. Desarrollo de los requisitos

### Módulo de ubicación separado de la interfaz
El código de geolocalización se encuentra en `src/services/geolocationService.js`, separado del HTML y de las vistas.
La función `readPosition()` devuelve una `Promise` con una lectura puntual (`latitude`, `longitude`, `accuracy` y `timestamp`).
Las opciones están justificadas en el código con el siguiente comentario:
```js
// Alta precisión para localizar una fuga; espera máxima de 10 s y una lectura
// de hasta 30 s para reducir consumo y evitar bloquear el formulario.
export const POSITION_OPTIONS = {enableHighAccuracy:true, timeout:10000, maximumAge:30000};
```
La función `locationError(error)` distingue los tres códigos estándar de la API:
- Código 1 (permiso denegado): Permiso denegado. Escribe una dirección. Para habilitarlo, abre los permisos del sitio desde el icono junto a la dirección del navegador, permite Ubicación y vuelve a intentarlo.
- Código 2 (ubicación no disponible): Ubicación no disponible: no se pudo obtener señal. Escribe una dirección o reintenta.
- Código 3 (tiempo agotado): Se agotó el tiempo de espera de ubicación. Escribe una dirección o reintenta.

### Permiso con contexto y Permissions API
En `src/views/apiViews.js` (vista `#/pipas`), la ubicación no se solicita al abrir la página, sino únicamente cuando el usuario hace clic en el botón "Usar mi ubicación" (`[data-locate-delivery]`).
Antes del botón se incluye un texto explicando para qué se ocupa el dato: "Indica dónde debe llegar la pipa. Tu ubicación se consulta solo al pulsar el botón para fijar el punto de entrega y calcular la ruta."
Con `permissionState()` se consulta `navigator.permissions.query({ name: 'geolocation' })` para mostrar en `[data-geo-permission]` si el permiso está concedido, denegado o pendiente, actualizándose cuando cambia de estado. Si el navegador no soporta la Permissions API, muestra el mensaje alternativo indicando que el permiso se comprobará al pulsar el botón.

### Alternativa cuando se deniega el permiso
Cuando el usuario bloquea el acceso a la ubicación (código 1), el formulario sigue funcionando normalmente porque cuenta con el campo de texto para escribir la dirección (`input[name="direccion"]`) y el apartado desplegable "Ajustar el punto manualmente" (`#delivery-coordinates`) donde se pueden capturar latitud y longitud a mano. Además, el mensaje en pantalla indica cómo volver a activar el permiso desde la barra de direcciones del navegador.

### Web Share con plan B
El servicio se implementó en `src/services/shareService.js` mediante la función `shareContent(data)`.
Primero comprueba si existe `navigator.share` y valida los datos con `navigator.canShare(data)`. Si el usuario cierra el menú nativo sin compartir, captura el error `AbortError` y devuelve el mensaje "Compartir cancelado." sin tratarlo como fallo.
Cuando el navegador no tiene soporte para `navigator.share`, aplica el plan B copiando el título, el texto y el enlace al portapapeles con `navigator.clipboard.writeText`, mostrando "Contenido copiado al portapapeles.".
Esta función se conectó en dos pantallas:
1. En `src/views/MapView.js` (`#/mapa`), con el botón "Compartir ficha de colonia" (`[data-share-colony]`).
2. En `src/views/apiViews.js` (`#/pipas`), con el botón "Compartir punto de entrega" (`[data-share-delivery]`).

### Service Worker actualizado y modo sin conexión
En `sw.js` se incrementó la versión del caché a `aquapaz-app-shell-v25` y se aseguraron dentro de `LOCAL_RESOURCES` los módulos `src/services/geolocationService.js` y `src/services/shareService.js` junto con las vistas actualizadas. Al abrir `#/pipas` y `#/mapa` sin conexión, el Service Worker responde desde el caché del App Shell y carga los datos guardados localmente en IndexedDB.

## 3. Tabla de pruebas documentadas

| Escenario | Procedimiento de prueba | Resultado esperado | Resultado obtenido |
| :--- | :--- | :--- | :--- |
| Permiso concedido | Entrar a `#/pipas`, permitir el acceso a la ubicación en el navegador y hacer clic en "Usar mi ubicación". | El estado del permiso cambia a concedido, se llenan los campos de latitud y longitud con las coordenadas actuales y aparece el aviso de punto de entrega actualizado. | Se cargaron las coordenadas `24.12` y `-110.32` en el formulario, el estado mostró "Permiso de ubicación: concedido" y se actualizó el mensaje de confirmación. |
| Permiso denegado | Bloquear el permiso de ubicación en el navegador y pulsar "Usar mi ubicación" en `#/pipas`. | Muestra el mensaje del código 1 indicando cómo habilitar el permiso otra vez, cambia el estado a denegado y deja capturar dirección y coordenadas manualmente. | Apareció el mensaje "Permiso denegado. Escribe una dirección. Para habilitarlo, abre los permisos del sitio..." y fue posible llenar la dirección y las coordenadas manuales sin errores. |
| Ubicación no disponible (Sensors) | En DevTools abrir la pestaña Sensors, elegir "Location unavailable" en Location y pulsar "Usar mi ubicación". | Muestra el mensaje correspondiente al código 2 indicando que no se pudo obtener señal y que se puede escribir la dirección o reintentar. | Se mostró en pantalla el texto "Ubicación no disponible: no se pudo obtener señal. Escribe una dirección o reintenta." |
| Tiempo de espera agotado (Timeout) | Simular fallo por tiempo de espera (código 3, límite de 10 segundos) al pulsar "Usar mi ubicación". | Muestra el mensaje del código 3 y vuelve a habilitar el botón sin bloquear el formulario. | Se mostró el mensaje "Se agotó el tiempo de espera de ubicación. Escribe una dirección o reintenta." y el formulario siguió disponible. |
| Sin conexión (Offline) | Verificar en DevTools que el Service Worker `aquapaz-app-shell-v25` esté activo, activar la casilla Offline en Network y recargar `#/pipas` y `#/mapa`. | Ambas vistas abren sin conexión desde el caché del Service Worker, mostrando los datos guardados y permitiendo usar los controles de ubicación manual y compartir. | Las pantallas `#/pipas` y `#/mapa` cargaron sin conexión desde `aquapaz-app-shell-v25` y los botones de compartir e ingreso manual funcionaron normalmente. |
| Sin `navigator.share` (Plan B) | En un navegador de escritorio sin menú nativo de compartir, pulsar "Compartir ficha de colonia" en `#/mapa` o "Compartir punto de entrega" en `#/pipas`. | Al no existir `navigator.share`, copia el título, resumen y enlace al portapapeles con `navigator.clipboard.writeText` y avisa al usuario. | Se copió el texto completo al portapapeles y se mostró el mensaje "Contenido copiado al portapapeles.". |
| Cancelación al compartir (`AbortError`) | Con `navigator.share` disponible, abrir el menú de compartir y cerrarlo sin elegir ninguna aplicación. | Detecta `AbortError` como cancelación del usuario y muestra un aviso informativo sin lanzar error en consola. | Se mostró el mensaje "Compartir cancelado." y no se registraron errores en la consola. |

## 4. Archivos del proyecto relacionados
- `src/services/geolocationService.js`
- `src/services/shareService.js`
- `src/views/apiViews.js`
- `src/views/MapView.js`
- `sw.js`
- `scripts/check-device-features.cjs`
