# Publicación y seguimiento SEO de PetWay

## Estado observado el 16 de diciembre de 2026

- `https://petway.uy/` y `https://www.petway.uy/` responden 200. La portada publicada todavía declara `petway.flasap.com.uy` como canonical y lo incluye en `robots.txt` y `sitemap.xml`.
- `https://petway.flasap.com.uy/` responde 404. El servidor de la web ya prepara redirecciones 301 para ese host, pero Dokploy debe volver a enviarle las solicitudes del subdominio para que surtan efecto.
- La configuración de ejemplo del backend ya usa `PUBLIC_WEB_ORIGIN=https://petway.uy`. Hay que comprobar el valor real en Dokploy antes de probar el cotizador.
- Se preparó en Search Console una propiedad de prefijo `https://petway.uy/` con verificación por etiqueta HTML. La etiqueta ya está en la portada de esta versión; se podrá pulsar **Verificar** cuando esté publicada. La propiedad del subdominio anterior aún debe añadirse y verificarse para solicitar el cambio de dirección.
- La cuenta de Google disponible no tiene ningún Perfil de Empresa cargado. Crear PetWay requiere confirmar los datos reales del negocio y completar la verificación que solicite Google.

## Orden de publicación

1. En Dokploy, configurar `petway.uy`, `www.petway.uy` y `petway.flasap.com.uy` como dominios de la **misma** aplicación web en el puerto 5173, con HTTPS válido. Conservar el subdominio anterior para que sus enlaces puedan redirigir. La aplicación responde 301 en los hosts alternativos y conserva ruta y query string. Verificar también que HTTP se redirige a HTTPS en el proxy o CDN.
2. Comprobar en el backend `PUBLIC_WEB_ORIGIN=https://petway.uy` y que `CORS_ORIGINS` incluye el Admin. Configurar la clave pública de Turnstile para `petway.uy`; si el widget o sus reglas siguen atados al subdominio anterior, actualizarlos.
3. Publicar únicamente la rama `seo-geo-main`, creada desde `main`, mediante revisión e integración en `main`. La rama `redesign` queda fuera de esta publicación. Probar con `curl -I` la portada y las tres variantes, y con una URL de cotización que contenga `?codigo=...`. Los hosts alternativos deben devolver 301 directamente a `https://petway.uy` con la misma ruta y parámetros. Probar el formulario, la consulta por código y WhatsApp en el dominio principal.
4. Revisar el HTML servido: canonical, `og:url`, datos `Organization` y `Service`, `robots.txt` y `sitemap.xml` deben usar `petway.uy`. Las páginas de servicio deben responder 200 en sus rutas con barra final; `cotizacion.html` debe seguir con `noindex`.
5. Cambiar a `https://petway.uy/` los enlaces propios en Instagram y cualquier otro perfil, firma o material digital que aún apunte al subdominio anterior.

## Search Console y visibilidad local

- Completar la verificación de `https://petway.uy/` y verificar `petway.flasap.com.uy` en Google Search Console. Enviar `https://petway.uy/sitemap.xml`, inspeccionar las portadas y las páginas de servicio, y comprobar la URL canónica seleccionada por Google. Cuando las redirecciones funcionen, solicitar el cambio de dirección del subdominio al dominio principal.
- Crear o completar el Perfil de Empresa de Google de PetWay como negocio de área de servicio. Usar nombre, URL, teléfono, horario, descripción y cobertura reales. Ocultar la dirección si no se atiende al público allí; no declarar zonas ni horarios que no se puedan cumplir. Subir fotografías propias y solicitar reseñas auténticas después de viajes realizados.
- Validar los datos estructurados con el validador de Schema.org y la prueba de resultados enriquecidos de Google. No se espera un resultado enriquecido especial para `Service`.

## Seguimiento semanal durante 90 días

Registrar fecha, consultas, URL mostrada, impresiones, clics, CTR y posición media de Search Console para “PetWay”, “traslado de mascotas Montevideo”, “traslados para mascotas” y otras consultas que generen impresiones. Separar búsquedas de marca y búsquedas de servicio. Revisar cobertura, errores y Core Web Vitals de móvil.

Para contar **cotizaciones originadas en búsqueda orgánica** hace falta una herramienta de analítica o un registro de atribución aprobado y configurado en producción; Search Console por sí solo mide clics hacia la web, no envíos del formulario. Comparar semanalmente las consultas recibidas y verificar manualmente si PetWay aparece citado en respuestas de IA para búsquedas comerciales locales. No considerar las búsquedas “traslados” o “mascotas” por sí solas como indicador principal del servicio.
