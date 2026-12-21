import 'dotenv/config';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConfig } from './config.mjs';

const root = resolve(fileURLToPath(new URL('../public/', import.meta.url)));
const config = readConfig(process.env);
const host = process.env.HOST || '127.0.0.1';
const servicePages = new Map([
  ['/cotizador', '/cotizador.html'],
  ['/traslados-de-mascotas-montevideo/', '/traslados-de-mascotas-montevideo.html'],
  ['/traslados-de-mascotas-interior/', '/traslados-de-mascotas-interior.html'],
]);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
};

createServer(async (request, response) => {
  let url;
  let pathname;
  try {
    url = new URL(request.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  }
  catch { response.writeHead(400).end(); return; }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const requestedPath = pathname;
  if (pathname === '/index.html') pathname = '/';
  for (const [canonicalPath, sourcePath] of servicePages) {
    const alias = canonicalPath.endsWith('/') ? canonicalPath.slice(0, -1) : `${canonicalPath}/`;
    if (pathname === sourcePath || pathname === alias) {
      pathname = canonicalPath;
      break;
    }
  }
  const location = `${pathname === requestedPath ? url.pathname : pathname}${url.search}`;
  const requestHost = request.headers.host?.split(':')[0]?.toLowerCase();
  if (requestHost === 'petway.flasap.com.uy' || requestHost === 'www.petway.uy') {
    response.writeHead(301, {
      Location: `https://petway.uy${location}`,
      'Cache-Control': 'public, max-age=3600',
    }).end();
    return;
  }

  if (location !== `${url.pathname}${url.search}`) {
    response.writeHead(308, { Location: location, 'Cache-Control': 'no-store' }).end();
    return;
  }

  const file = resolve(root, `.${servicePages.get(pathname) || (pathname === '/' ? '/index.html' : pathname)}`);
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }

  try {
    const content = (file === resolve(root, 'index.html') || file === resolve(root, 'cotizacion.html')
      || file === resolve(root, 'cotizador.html'))
      ? (await readFile(file, 'utf8'))
        .replace('__WHATSAPP_NUMBER__', config.whatsappNumber)
        .replace('__ENABLE_MAP__', String(config.enableMap))
        .replace('__ENABLE_MESSAGE__', String(config.enableMessage))
        .replace('__TURNSTILE_SITE_KEY__', config.turnstileSiteKey || '')
        .replace('__BACKEND_API_URL__', config.backendApiUrl)
      : await readFile(file);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream',
      'Cache-Control': extname(file) === '.html' || extname(file) === '.css' ? 'no-store'
        : /-[a-f0-9]{8}\.webp$/.test(file) ? 'public, max-age=31536000, immutable'
          : 'public, max-age=3600',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 500).end();
  }
}).listen(config.port, host, () => {
  console.log(`PetWay disponible en http://${host}:${config.port}`);
});
