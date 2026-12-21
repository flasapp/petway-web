# PetWay · primera maqueta visual de la web

Landing pública de PetWay. Para verla localmente, desde este repositorio:

```bash
npm run dev
```

Abrir `http://127.0.0.1:5173` en el navegador. Para usar otro puerto: `PORT=5174 npm run dev`. No abrir `public/index.html` directamente ni con Live Server: la URL de la API y la clave pública se inyectan al iniciar el servidor. Requiere Node.js 18 o posterior y `npm install` antes del primer uso. Diseñado para escritorio y móvil; cotizar no constituye una reserva.

## Despliegue en Dokploy

Crear una **Application** conectada al repositorio y la rama que se va a publicar. Elegir **Dockerfile** como tipo de build y configurar:

| Campo | Valor |
| --- | --- |
| Build Path | `/` |
| Dockerfile Path | `Dockerfile` |
| Docker Context Path | `.` |
| Puerto del dominio | `5173` |

Dokploy construye la imagen con el `pnpm-lock.yaml` versionado. El Dockerfile escucha en `0.0.0.0:5173` dentro del contenedor; en el desarrollo local el servidor sigue limitado a `127.0.0.1`. En **Environment**, cargar las variables de `.env.example` con los valores reales, especialmente `BACKEND_API_URL` y la clave pública de Turnstile invisible. Son variables de ejecución: el archivo `.env` local no se copia a la imagen ni debe subirse al repositorio. Configurar el widget de Turnstile en modo Invisible y autorizar el dominio publicado.

Con GitHub conectado mediante la integración de Dokploy, los pushes a la rama configurada disparan el despliegue automático. Con otros proveedores, activar **Auto Deploy** y configurar el webhook de Dokploy. Referencias: [tipo de build](https://docs.dokploy.com/docs/core/applications/build-type), [despliegue automático](https://docs.dokploy.com/docs/core/auto-deploy) y [volúmenes](https://docs.dokploy.com/docs/core/applications/advanced).

## Cotizaciones y cálculo

El navegador llama directamente a `GET /api/v1/public/places` y `POST /api/v1/public/quotes` del backend. Antes, Turnstile invisible obtiene una sesión mediante `POST /api/v1/public/verify-human`. El backend valida la sesión, limita las solicitudes, registra cada cotización y calcula el precio. La página `/cotizador` muestra el resultado y prepara la consulta por WhatsApp. La portada y las páginas de servicio enlazan a esa ruta. Si falla Google, la cotización se guarda como pendiente; si falla la verificación, no se registra y queda disponible WhatsApp.

`/cotizacion.html` permite consultar una cotización web por su código de 12 caracteres, compartir el enlace y editar el recorrido y horario sin salir de la página. La consulta pública devuelve solo direcciones, fecha, tipo de viaje y precios para el cliente; no entrega costos, tarifas internas ni márgenes. La edición requiere la sesión Turnstile, recalcula el precio y conserva el código. Una cotización asociada a un traslado o vencida ya no se puede editar. Quien conozca el código puede ver y editar una cotización vigente; no se incluyen datos de contacto en la respuesta pública.

Las claves privadas, tarifas, límite mensual de Google y polígono de Montevideo viven en `apps/petway-backend`. La landing muestra los precios regular y de seguidores devueltos por la API.

El formulario ofrece una casilla opcional «Quiero recibir la cotización por mail». Al marcarla exige una dirección válida, crea o reutiliza un cliente con ese correo antes de guardar la cotización, la asocia al cliente y muestra si el backend pudo entregar la copia al servidor SMTP. La cotización queda creada aunque el correo falle. La dirección se guarda en el cliente asociado y la cotización registra si se pidió el envío.

`ENABLE_MESSAGE=true` muestra la vista previa y «Copiar consulta». `ENABLE_MAP=true` muestra un enlace al recorrido completo en Google Maps si la API está configurada para devolverlo. Para activarlo, habilitar también `ENABLE_MAP=true` en la API. El enlace no contiene la clave de Google. Las variables se leen al arrancar cada servidor.

Para pruebas locales, iniciar primero `apps/petway-backend` con la migración aplicada y luego la web. Configurar el origen público y la clave privada de Turnstile en el backend, y la clave pública Invisible en la web. `npm test` verifica la configuración; las pruebas del cálculo viven en `apps/petway-backend/tests/quotation.test.js`.

## Lo provisional

- PetWay es el nombre de trabajo elegido por el emprendedor el 2026-11-20. El logo PNG transparente muestra una camioneta con un perro y un gato; la disponibilidad registral y digital del nombre sigue sin verificar.
- Los botones de WhatsApp abren el chat del número del emprendimiento (`099553986`, Uruguay; `+59899553986` en formato internacional).
- Los enlaces «Cotizar viaje» del hero, las tarjetas y la sección de contacto llevan a [la página del cotizador](public/cotizador.html), controlada por [trip-form.js](public/trip-form.js), con un único campo de fecha y hora. El calendario se muestra con [Flatpickr](package.json), en español y con estilos de PetWay; sus archivos están guardados en `public/vendor/flatpickr` para que la maqueta funcione sin CDN. El formulario muestra el cálculo disponible y prepara la consulta para WhatsApp con los datos del viaje y las preguntas por disponibilidad y precio. La persona debe pulsar Enviar en WhatsApp; esto no confirma una reserva. El número se configura en `data-whatsapp-number` dentro de `public/cotizador.html`. El pin de Google Maps está desactivado; las ubicaciones pueden escribirse o elegirse de las sugerencias.
- La sección de cuidado usa una foto propia editada del exterior de la camioneta y una imagen generada del espacio preparado. El espacio para una futura foto de las personas responsables sigue visible.
- El texto visible explica que los perros viajan en caniles cerrados y ventilados dentro de la cúpula, y que cada gato viaja en su transportín, proporcionado por el dueño y sujeto con cinturón en el asiento trasero. Los detalles técnicos pendientes están en la documentación operativa del workspace local.
- Los textos del proceso, preguntas y condiciones deben revisarse al cerrar las políticas comerciales y operativas.
- Fredoka y Nunito Sans se cargan desde Google Fonts para la prueba visual; aún no están aprobadas como tipografías de marca.

## Recorrido animado

La escena de viaje de `public/index.html` combina un recorrido SVG original con **dos imágenes transparentes independientes**: `public/assets/camioneta-base.png` detrás y `public/assets/perro-sonriente-recorte.png` encima de la cúpula. El perro se sale deliberadamente de la silueta del vehículo; es un montaje conceptual, no una foto del traslado ni un mapa real. Ambas capas están dentro del mismo grupo SVG y avanzan juntas. `public/route-animation.js` vincula su posición y el tramo pintado al scroll. El mapa queda fijo en pantalla durante el trayecto; las tarjetas siguientes aparecen después de llegar al destino. La camioneta avanza al bajar y retrocede al subir, siguiendo la posición actual del scroll. El botón final permite repetir el viaje desde Origen. No requiere video ni bibliotecas externas.

Un globo de conversación acompaña al vehículo en tres momentos: en Origen pregunta desde dónde salen las mascotas, en el punto medio cuántas viajan y en Destino hacia dónde van. Entre esos puntos se oculta para despejar el recorrido. El texto bajo el mapa explica cada dato según la etapa alcanzada y conserva esa explicación hasta la siguiente etapa. El título permanece visible durante el recorrido.

El recorrido de la camioneta sigue el scroll tanto en la vista local como en la web publicada. Los textos de cada etapa cambian con un breve fade y desplazamiento vertical.

Prompts finales usados con la herramienta integrada `image_gen`:

```text
Base de la camioneta, editada desde assets/camioneta-perro-cupula.png:
Edit target: the attached transparent side-view silver-gray compact pickup truck. Remove the entire smiling puppy face sticker/decal from the dark charcoal rear canopy and restore that area as a plain, clean dark charcoal canopy side panel/window matching its surrounding material. Preserve every other aspect of the truck: same right-facing side profile, cab, bed canopy shape, silver body, two wheels, lighting, proportions, transparent background and full framing. Exactly one EMPTY pickup truck, with no dog or other animals anywhere, no text, logos, badges, scenery, road, map or watermark. This will be used as the BACK LAYER beneath a separately positioned dog image, so keep the canopy clearly visible and uninterrupted.

Recorte del perro, derivado de assets/camioneta-perro-doble.png:
Create a SEPARATE transparent foreground cutout asset from the smiling golden dog in the reference image. Output ONLY the dog, centered: an expressive golden retriever-type head with both floppy ears, happy bright eyes, wide open smiling mouth, pink tongue, and a little natural chest fur tapering at the bottom. Preserve this dog's friendly face and photorealistic fur. No vehicle, truck, canopy, glass, window, frame, road, scenery, people, text, logo, badge, stickers, shadow plate or background whatsoever. Do not crop any ears or the top of the head. The dog should have a clean natural alpha silhouette with generous transparent margin. This will be placed as an independent LARGE foreground layer over a pickup truck image, intentionally extending beyond the canopy silhouette, so do not constrain it to any vehicle shape.
```

## Imagen conceptual

`public/assets/perro-gato-conceptual.png` fue generada con la herramienta integrada `image_gen` para este prototipo. No representa mascotas de clientes ni prueba del servicio. La imagen se reemplazará si se dispone de fotografías propias con permiso.

Prompt usado:

```text
Use case: photorealistic-natural
Asset type: conceptual hero image for a pet transport website visual mockup
Primary request: A friendly medium-sized mixed-breed dog and a domestic short-haired tabby cat sitting calmly side by side, full bodies visible, natural attentive expressions. They are generic representative pets, not any real client's animals.
Scene/backdrop: clean studio cutout with genuinely transparent background.
Style/medium: premium natural editorial pet photography, realistic fur and anatomy, not cartoonish.
Composition/framing: both animals centered as a cohesive group, dog slightly taller behind and to the left, cat in front to the right, generous clean space around silhouettes, no cropped paws or ears.
Lighting/mood: soft daylight, warm and trustworthy, subtle realistic shadow under paws.
Color palette: neutral fur tones that work against pastel mint #9CE6BD and warm off-white.
Constraints: no vehicle, no cage, no carrier, no people, no collar branding, no text, no logo, no watermark.
```

La migración de dominio y el seguimiento SEO se detallan en [SEO-OPERACION.md](SEO-OPERACION.md).
