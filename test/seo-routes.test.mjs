import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer, request as httpRequest } from 'node:http';
import { once } from 'node:events';

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  server.close();
  await once(server, 'close');
  return port;
}

function get(port, path, host = 'petway.uy') {
  return new Promise((resolve, reject) => {
    const request = httpRequest({ hostname: '127.0.0.1', port, path, headers: { Host: host } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
    });
    request.on('error', reject);
    request.end();
  });
}

test('serves canonical pages and redirects former domains without losing quote codes', async (context) => {
  const port = await freePort();
  const server = spawn(process.execPath, ['scripts/dev-server.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      HOST: '127.0.0.1', PORT: String(port),
      WHATSAPP_NUMBER: '59899553986', BACKEND_API_URL: 'https://api.example.com/api/v1',
      TURNSTILE_SITE_KEY: 'public-key',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  context.after(() => server.kill());
  await Promise.race([
    new Promise((resolve, reject) => {
      server.stdout.once('data', resolve);
      server.once('exit', (code) => reject(new Error(`Web server exited with ${code}`)));
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Web server did not start')), 5000)),
  ]);

  const oldQuote = await get(port, '/cotizacion.html?codigo=A1B2C3D4E5F6', 'petway.flasap.com.uy');
  assert.equal(oldQuote.status, 301);
  assert.equal(oldQuote.headers.location, 'https://petway.uy/cotizacion.html?codigo=A1B2C3D4E5F6');

  const wwwHome = await get(port, '/', 'www.petway.uy');
  assert.equal(wwwHome.status, 301);
  assert.equal(wwwHome.headers.location, 'https://petway.uy/');

  const home = await get(port, '/');
  assert.equal(home.status, 200);
  assert.match(home.body, /rel="canonical" href="https:\/\/petway\.uy\/"/);
  assert.match(home.body, /assets\/perro-gato-conceptual-da7645b5\.webp/);
  assert.match(home.body, /href="\/cotizador"/);
  assert.doesNotMatch(home.body, /<dialog/);

  const estimator = await get(port, '/cotizador');
  assert.equal(estimator.status, 200);
  assert.match(estimator.body, /rel="canonical" href="https:\/\/petway\.uy\/cotizador"/);
  assert.match(estimator.body, /id="trip-form"/);
  assert.match(estimator.body, /https:\/\/api\.example\.com\/api\/v1/);
  assert.doesNotMatch(estimator.body, /data-pin-for|data-pin-map|MAPS_BROWSER_API_KEY/);
  assert.equal((await get(port, '/cotizador/')).headers.location, '/cotizador');
  assert.equal((await get(port, '/cotizador.html')).headers.location, '/cotizador');

  for (const slug of ['montevideo', 'interior']) {
    const path = `/traslados-de-mascotas-${slug}/`;
    const page = await get(port, path);
    assert.equal(page.status, 200);
    assert.match(page.body, new RegExp(`rel="canonical" href="https://petway\\.uy${path}"`));
    assert.equal((await get(port, path.slice(0, -1))).headers.location, path);
    assert.equal((await get(port, `${path.slice(0, -1)}.html`)).headers.location, path);
  }

  const sitemap = await get(port, '/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.doesNotMatch(sitemap.body, /flasap/);
  assert.match(sitemap.body, /https:\/\/petway\.uy\/traslados-de-mascotas-interior\//);
  assert.match(sitemap.body, /https:\/\/petway\.uy\/cotizador/);
  const robots = await get(port, '/robots.txt');
  assert.match(robots.body, /Sitemap: https:\/\/petway\.uy\/sitemap\.xml/);
  for (const html of [home.body, ...await Promise.all(['montevideo', 'interior'].map(async (slug) =>
    (await get(port, `/traslados-de-mascotas-${slug}/`)).body))]) {
    const schema = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(schema);
    assert.doesNotMatch(schema, /petway\.flasap\.com\.uy/);
    assert.ok(JSON.parse(schema));
  }
  const quote = await get(port, '/cotizacion.html?codigo=A1B2C3D4E5F6');
  assert.match(quote.body, /name="robots" content="noindex, follow"/);
});
