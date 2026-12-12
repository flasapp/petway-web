# PetWay · web pública

Sitio público para conocer el servicio de traslado de mascotas, cotizar un viaje y consultar una cotización existente. Una cotización **no reserva** el traslado; la disponibilidad se confirma al coordinar.

## Desarrollo local

```bash
npm install
npm run dev
```

Abrir `http://127.0.0.1:5173/`. Para usar otro puerto: `PORT=5174 npm run dev`. Se requiere Node.js 18 o posterior. El servidor inyecta la URL de la API y la clave pública de Turnstile al servir el HTML; no abrir `public/index.html` directamente ni con Live Server.

La web tiene tres páginas: `index.html` (servicio y formulario), `cotizacion.html` (consulta y edición por código) y `privacidad.html`. El sistema visual está documentado en [DESIGN.md](DESIGN.md) y la información de producto verificada en [PRODUCT.md](PRODUCT.md).

## Cotizaciones y cálculo

El navegador usa `GET /api/v1/public/places` y `POST /api/v1/public/quotes` del backend. Antes, Turnstile invisible obtiene una sesión mediante `POST /api/v1/public/verify-human`. El backend valida la sesión, limita las solicitudes, registra la cotización y calcula el precio. Si no puede calcular una ruta, la cotización queda pendiente de revisión. El formulario conserva la opción de recibir una copia por correo.

`/cotizacion.html` permite buscar una cotización por su código de 12 caracteres, compartir el enlace y editar recorrido y horario. La edición requiere una sesión Turnstile, recalcula el precio y conserva el código. Una cotización vencida o asociada a un traslado ya no se puede editar. Quien tenga un código vigente puede ver y editar esa cotización, por lo que la página de privacidad lo explica.

La landing y la página de cotización muestran los precios regular y de seguidores que devuelve la API. `ENABLE_MESSAGE=true` habilita la vista previa y copia de la consulta; `ENABLE_MAP=true` habilita el enlace de Google Maps cuando también está activado en la API. El número de WhatsApp y las demás variables públicas se configuran en el servidor según `.env.example`.

Para probar el flujo completo localmente, iniciar primero `apps/petway-backend` con la migración aplicada y configurar el origen público y Turnstile en ambos servicios. `npm test` verifica la configuración de la web; las pruebas de cálculo están en `apps/petway-backend/tests/quotation.test.js`.

## Diseño y contenido

El rediseño «Ruta en claro» conserva el logo y el verde menta de PetWay. La portada usa una fotografía editada de la camioneta propia y una ilustración de recorrido; las secciones siguientes reducen el texto y dejan más espacio. Las imágenes de la ruta son decorativas y no representan un mapa ni un viaje real. Los archivos servidos están en `public/assets/plates/`; el logo original está en `public/assets/petway-horizontal.png`.

Los botones «Cotizar viaje» abren el mismo [formulario](public/trip-form.js), con calendario local de Flatpickr en español. La página de consulta usa [cotizacion.js](public/cotizacion.js). El diseño se adapta a escritorio y móvil y respeta la preferencia de movimiento reducido.

No hay testimonios, certificaciones ni detalles del interior de la camioneta afirmados en la web sin evidencia propia. El texto comercial y las condiciones se deben revisar si cambian las políticas del servicio.

## Despliegue en Dokploy

Crear una **Application** conectada al repositorio y la rama a publicar. Elegir **Dockerfile** como tipo de build:

| Campo | Valor |
| --- | --- |
| Build Path | `/` |
| Dockerfile Path | `Dockerfile` |
| Docker Context Path | `.` |
| Puerto del dominio | `5173` |

Dokploy construye la imagen con `pnpm-lock.yaml`. El contenedor escucha en `0.0.0.0:5173`; el servidor de desarrollo local se limita a `127.0.0.1`. Cargar las variables de `.env.example` en **Environment**, especialmente `BACKEND_API_URL` y la clave pública de Turnstile invisible. Configurar el widget con el dominio publicado. El archivo `.env` local no se copia a la imagen ni debe subirse al repositorio.
