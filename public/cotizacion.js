const api = document.body.dataset.backendApiUrl;
const siteKey = document.body.dataset.turnstileSiteKey;
const whatsappNumber = document.body.dataset.whatsappNumber;
const mapsKey = document.body.dataset.mapsBrowserApiKey;
const lookupForm = document.querySelector('#lookup-form');
const codeInput = document.querySelector('#quote-code');
const lookupStatus = document.querySelector('#lookup-status');
const intro = document.querySelector('.intro');
const directStatus = document.querySelector('#direct-status');
const view = document.querySelector('#quote-view');
const editSection = document.querySelector('#edit-section');
const editForm = document.querySelector('#edit-form');
const editStatus = document.querySelector('#edit-status');
const actionStatus = document.querySelector('#action-status');
const fields = {
  origin: document.querySelector('#edit-origin'),
  destination: document.querySelector('#edit-destination'),
  return: document.querySelector('#edit-return'),
  date: document.querySelector('#edit-date'),
  time: document.querySelector('#edit-time'),
  wait: document.querySelector('#edit-wait'),
};
const money = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 });
const formatMoney = (value) => `UYU ${money.format(value)}`;
const dateTime = new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const shortDate = new Intl.DateTimeFormat('es-UY', { timeZone: 'America/Montevideo', day: 'numeric', month: 'long', year: 'numeric' });
let quote = null;
let publicSession = null;
let sessionExpires = 0;
let challengePromise = null;
const editPins = { origin: null, destination: null, return: null };
let editPinTarget = null;
let editCandidate = null;
let editMap = null;
let editCircle = null;
let mapLoadPromise = null;

function setText(selector, value) { document.querySelector(selector).textContent = value || ''; }
function localParts(value) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Montevideo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value));
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return { date: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}
function formattedDate(value) { return dateTime.format(new Date(value)); }
function shareUrl() { return new URL(`cotizacion.html?codigo=${encodeURIComponent(quote.code)}`, location.href).href; }
function selectedRoundTrip() { return editForm.querySelector('input[name="round-trip"]:checked').value === 'yes'; }

function render(data) {
  quote = data;
  document.body.classList.add('has-quote');
  const expired = data.valid_until && new Date(data.valid_until) < new Date();
  const priced = data.regular_price_uyu !== null && Number.isFinite(Number(data.regular_price_uyu));
  const roundTrip = Boolean(data.round_trip);
  setText('#display-code', data.code);
  setText('#origin-text', data.origin_address);
  setText('#destination-text', data.destination_address);
  setText('#date-text', formattedDate(data.departure_at));
  setText('#type-text', roundTrip ? 'Ida y vuelta' : 'Solo ida');
  setText('#return-text', data.return_address || data.origin_address);
  setText('#wait-text', `${60 + Number(data.extra_wait_minutes || 0)} minutos incluidos en el viaje`);
  document.querySelector('#return-row').hidden = !roundTrip;
  document.querySelector('#wait-row').hidden = !roundTrip;
  const validity = document.querySelector('#validity');
  validity.textContent = data.valid_until ? `Válida hasta el ${shortDate.format(new Date(data.valid_until))}. Sujeta a disponibilidad.` : 'Sujeta a disponibilidad.';
  const state = document.querySelector('#quote-state');
  state.textContent = expired ? 'Plazo vencido' : priced ? 'Lista para consultar' : 'Precio a confirmar';
  state.classList.toggle('expired', Boolean(expired));
  document.querySelector('.price-caption').textContent = priced ? 'Precio estimado del viaje' : 'Precio del viaje';
  document.querySelector('#regular-price-label').hidden = !priced;
  setText('#price-text', priced ? formatMoney(Number(data.regular_price_uyu)) : 'A confirmar');
  setText('#price-note', priced ? 'Confirmamos el precio y el seguimiento de la cuenta al coordinar.' : 'El importe se confirmará de forma manual.');
  const follower = document.querySelector('#follower-offer');
  follower.hidden = !priced || data.follower_price_uyu === null;
  if (!follower.hidden) setText('#follower-text', formatMoney(Number(data.follower_price_uyu)));
  const map = document.querySelector('#map-link');
  map.hidden = !data.map_url;
  if (data.map_url) map.href = data.map_url; else map.removeAttribute('href');
  const whatsText = [
    `Hola, quiero consultar disponibilidad para la cotización ${data.code}.`,
    `Origen: ${data.origin_address}`,
    `Destino: ${data.destination_address}`,
    `Salida: ${formattedDate(data.departure_at)}`,
    `Viaje: ${roundTrip ? 'ida y vuelta' : 'solo ida'}`,
    ...(priced ? [`Precio estimado: ${formatMoney(Number(data.regular_price_uyu))}`] : []),
    `Enlace: ${shareUrl()}`,
  ].join('\n');
  document.querySelector('#whatsapp-link').href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsText)}`;
  document.querySelector('#edit-button').hidden = !data.editable;
  document.querySelector('.quote-actions p').textContent = data.editable
    ? 'Quien tenga el enlace puede ver y editar esta cotización.'
    : 'Quien tenga el enlace puede ver esta cotización.';
  view.hidden = false;
  editSection.hidden = true;
  document.querySelector('#quote-title').focus({ preventScroll: true });
}

async function loadQuote(rawCode, { fromUrl = false } = {}) {
  const code = String(rawCode).trim().toUpperCase();
  const validCode = /^[A-F0-9]{12}$/.test(code);
  codeInput.value = code;
  document.body.classList.remove('has-quote');
  document.body.classList.toggle('direct-quote', fromUrl && validCode);
  intro.hidden = fromUrl && validCode;
  directStatus.hidden = !fromUrl || !validCode;
  view.hidden = true;
  editSection.hidden = true;
  actionStatus.textContent = '';
  if (!validCode) {
    view.hidden = true;
    lookupStatus.textContent = 'Revisá el código: debe tener 12 caracteres entre 0–9 y A–F.';
    codeInput.focus();
    return;
  }
  if (!api || api.startsWith('__')) {
    intro.hidden = false;
    directStatus.hidden = true;
    document.body.classList.remove('direct-quote');
    lookupStatus.textContent = 'No pudimos conectar con las cotizaciones. Intentá más tarde.';
    return;
  }
  lookupStatus.textContent = 'Buscando tu cotización…';
  lookupForm.querySelector('button').disabled = true;
  try {
    const response = await fetch(`${api}/public/quotes/${code}`, { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No pudimos abrir la cotización.');
    history.replaceState(null, '', `?codigo=${encodeURIComponent(code)}`);
    lookupStatus.textContent = '';
    directStatus.hidden = true;
    render(result.data);
    if (location.hash === '#editar' && result.data.editable) document.querySelector('#edit-button').click();
  } catch (error) {
    view.hidden = true;
    intro.hidden = false;
    directStatus.hidden = true;
    document.body.classList.remove('direct-quote');
    lookupStatus.textContent = error instanceof TypeError ? 'No pudimos conectar. Revisá tu conexión e intentá de nuevo.' : error.message;
  } finally { lookupForm.querySelector('button').disabled = false; }
}

lookupForm.addEventListener('submit', (event) => { event.preventDefault(); loadQuote(codeInput.value); });
codeInput.addEventListener('input', () => { lookupStatus.textContent = ''; });
const urlParams = new URLSearchParams(location.search);
const initialCode = urlParams.get('codigo') || urlParams.get('code');
if (initialCode) loadQuote(initialCode, { fromUrl: true });

document.querySelector('#share-button').addEventListener('click', async () => {
  const url = shareUrl();
  try {
    if (navigator.share) await navigator.share({ title: `Cotización PetWay ${quote.code}`, url });
    else { await navigator.clipboard.writeText(url); actionStatus.textContent = 'Enlace copiado. Ya podés compartirlo.'; }
  } catch (error) {
    if (error.name !== 'AbortError') actionStatus.textContent = 'No pudimos compartir el enlace. Copiá la dirección de esta página.';
  }
});

function ensureSession() {
  if (publicSession && Date.now() < sessionExpires) return Promise.resolve(publicSession);
  if (challengePromise) return challengePromise;
  challengePromise = new Promise((resolve, reject) => {
    if (!siteKey || siteKey.startsWith('__')) { reject(new Error('La verificación no está disponible en este momento.')); return; }
    const widget = document.createElement('div');
    widget.style.position = 'absolute';
    widget.style.left = '-9999px';
    document.body.append(widget);
    const show = () => window.turnstile.render(widget, {
      sitekey: siteKey,
      action: 'quote',
      callback: async (token) => {
        try {
          const response = await fetch(`${api}/public/verify-human`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'No pudimos verificar la solicitud.');
          publicSession = data.session;
          sessionExpires = Date.now() + data.expiresIn * 1000;
          resolve(publicSession);
        } catch (error) { reject(error); }
      },
      'error-callback': () => reject(new Error('No pudimos verificar la solicitud. Intentá de nuevo.')),
      'expired-callback': () => { publicSession = null; sessionExpires = 0; },
    });
    if (window.turnstile) show();
    else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = show;
      script.onerror = () => reject(new Error('No pudimos cargar la verificación. Intentá de nuevo.'));
      document.head.append(script);
    }
  }).finally(() => { challengePromise = null; });
  return challengePromise;
}

function fillEditForm() {
  fields.origin.value = quote.origin_address;
  fields.origin.dataset.placeId = quote.origin_place_id || '';
  fields.destination.value = quote.destination_address;
  fields.destination.dataset.placeId = quote.destination_place_id || '';
  fields.return.value = quote.return_address && quote.return_address !== quote.origin_address ? quote.return_address : '';
  fields.return.dataset.placeId = quote.return_place_id || '';
  editPins.origin = quote.origin_pin || null;
  editPins.destination = quote.destination_pin || null;
  editPins.return = quote.return_pin || null;
  document.querySelector('#edit-contact').hidden = true;
  document.querySelector('#edit-email').value = '';
  document.querySelector('#edit-phone').value = '';
  const parts = localParts(quote.departure_at);
  fields.date.value = parts.date;
  fields.time.value = parts.time;
  editForm.querySelector(`input[name="round-trip"][value="${quote.round_trip ? 'yes' : 'no'}"]`).checked = true;
  fields.wait.value = Number(quote.extra_wait_minutes || 0);
  toggleRoundTrip();
}
function toggleRoundTrip() {
  document.querySelector('#edit-wait-field').hidden = !selectedRoundTrip();
  document.querySelector('#edit-return-field').hidden = !selectedRoundTrip();
}
editForm.querySelectorAll('input[name="round-trip"]').forEach((radio) => radio.addEventListener('change', toggleRoundTrip));
for (let hour = 0; hour < 24; hour++) for (const minute of ['00', '30']) {
  const value = `${String(hour).padStart(2, '0')}:${minute}`;
  fields.time.add(new Option(value, value));
}

document.querySelector('#edit-button').addEventListener('click', async () => {
  actionStatus.textContent = '';
  fillEditForm();
  editSection.hidden = false;
  document.querySelector('#edit-title').focus({ preventScroll: true });
  editSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  editStatus.textContent = 'Preparando la edición…';
  try { await ensureSession(); editStatus.textContent = ''; }
  catch (error) { editStatus.textContent = error.message; }
});
document.querySelector('#cancel-edit').addEventListener('click', () => { editSection.hidden = true; editStatus.textContent = ''; document.querySelector('#edit-button').focus(); });

function loadEditMap() {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (!mapsKey || mapsKey.startsWith('__')) return Promise.reject(new Error('El mapa no está disponible. Podés escribir la ubicación.'));
  if (mapLoadPromise) return mapLoadPromise;
  mapLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const callback = 'petwayEditMapReady';
    let finished = false;
    const done = (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      delete window[callback];
      if (error) reject(error); else resolve(window.google.maps);
    };
    const timer = setTimeout(() => done(new Error('El mapa tardó demasiado. Podés escribir la ubicación.')), 15000);
    window[callback] = () => done();
    script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(mapsKey) + '&v=weekly&loading=async&callback=' + callback;
    script.async = true;
    script.onerror = () => done(new Error('No pudimos abrir el mapa. Podés escribir la ubicación.'));
    document.head.append(script);
  }).catch((error) => { mapLoadPromise = null; throw error; });
  return mapLoadPromise;
}

document.querySelectorAll('[data-edit-pin]').forEach((button) => button.addEventListener('click', async () => {
  editPinTarget = button.dataset.editPin;
  editCandidate = editPins[editPinTarget];
  const panel = document.querySelector('#edit-pin-panel');
  panel.hidden = false;
  document.querySelector('#edit-pin-use').disabled = !editCandidate;
  document.querySelector('#edit-pin-status').textContent = 'Cargando mapa…';
  try {
    const maps = await loadEditMap();
    if (panel.hidden || editPinTarget !== button.dataset.editPin) return;
    if (!editMap) {
      editMap = new maps.Map(document.querySelector('#edit-pin-map'), { center: { lat: -32.8, lng: -56.2 }, zoom: 6, mapTypeControl: false, streetViewControl: false });
      editMap.addListener('click', (event) => {
        editCandidate = { lat: event.latLng.lat(), lng: event.latLng.lng() };
        document.querySelector('#edit-pin-use').disabled = false;
        document.querySelector('#edit-pin-status').textContent = 'Punto marcado.';
        if (editCircle) editCircle.setMap(null);
        editCircle = new maps.Circle({ map: editMap, center: editCandidate, radius: 130, strokeColor: '#27664b', fillColor: '#4acb7a', fillOpacity: 0.35 });
      });
    }
    if (editCircle) editCircle.setMap(null);
    editCircle = editCandidate ? new maps.Circle({ map: editMap, center: editCandidate, radius: 130, strokeColor: '#27664b', fillColor: '#4acb7a', fillOpacity: 0.35 }) : null;
    editMap.setCenter(editCandidate || { lat: -32.8, lng: -56.2 });
    editMap.setZoom(editCandidate ? 13 : 6);
    document.querySelector('#edit-pin-status').textContent = editCandidate ? 'Punto marcado. Podés moverlo tocando el mapa.' : 'Tocá el mapa para elegir el punto.';
    maps.event.trigger(editMap, 'resize');
  } catch (error) { document.querySelector('#edit-pin-status').textContent = error.message; }
}));
document.querySelector('#edit-pin-close').addEventListener('click', () => { document.querySelector('#edit-pin-panel').hidden = true; editPinTarget = null; });
document.querySelector('#edit-pin-use').addEventListener('click', () => {
  if (!editPinTarget || !editCandidate) return;
  editPins[editPinTarget] = editCandidate;
  fields[editPinTarget].dataset.placeId = '';
  document.querySelector('#edit-pin-panel').hidden = true;
  editStatus.textContent = 'Punto marcado. Guardá los cambios para recalcular.';
  editPinTarget = null;
});

for (const input of [fields.origin, fields.destination, fields.return]) {
  const suggestions = input.nextElementSibling;
  let timer;
  let controller;
  input.addEventListener('input', () => {
    input.dataset.placeId = '';
    const name = input === fields.origin ? 'origin' : input === fields.destination ? 'destination' : 'return';
    editPins[name] = null;
    clearTimeout(timer);
    controller?.abort();
    suggestions.hidden = true;
    suggestions.replaceChildren();
    const query = input.value.trim();
    if (query.length < 4 || !publicSession || Date.now() >= sessionExpires) return;
    timer = setTimeout(async () => {
      controller = new AbortController();
      try {
        const response = await fetch(`${api}/public/places?q=${encodeURIComponent(query)}`, { headers: { 'X-Public-Session': publicSession }, signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        for (const match of data.suggestions || []) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = match.label;
          button.addEventListener('click', () => {
            input.value = match.label;
            input.dataset.placeId = match.id;
            editPins[input === fields.origin ? 'origin' : input === fields.destination ? 'destination' : 'return'] = null;
            suggestions.hidden = true;
          });
          suggestions.append(button);
        }
        suggestions.hidden = !suggestions.children.length;
      } catch (error) { if (error.name !== 'AbortError') editStatus.textContent = 'No pudimos buscar direcciones. Intentá de nuevo.'; }
    }, 300);
  });
  input.addEventListener('blur', () => setTimeout(() => { suggestions.hidden = true; }, 150));
}

editForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  editStatus.textContent = '';
  const roundTrip = selectedRoundTrip();
  const wait = Number(fields.wait.value);
  const departure = Date.parse(`${fields.date.value}T${fields.time.value}:00-03:00`);
  if (!fields.origin.value.trim() || !fields.destination.value.trim()) {
    editStatus.textContent = 'Completá origen y destino.'; return;
  }
  if (!Number.isFinite(departure) || departure <= Date.now() || (roundTrip && (!Number.isInteger(wait) || wait < 0 || wait > 1380 || wait % 30))) {
    editStatus.textContent = 'Elegí una fecha futura y una espera en intervalos de 30 minutos.'; return;
  }
  const button = editForm.querySelector('button[type="submit"]');
  button.disabled = true;
  editStatus.textContent = 'Guardando y recalculando…';
  try {
    await ensureSession();
    const response = await fetch(`${api}/public/quotes/${quote.code}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Public-Session': publicSession },
      body: JSON.stringify({ originAddress: fields.origin.value.trim(), destinationAddress: fields.destination.value.trim(),
        returnAddress: roundTrip && fields.return.value.trim() ? fields.return.value.trim() : undefined,
        originId: fields.origin.dataset.placeId || undefined, destinationId: fields.destination.dataset.placeId || undefined,
        returnId: roundTrip && fields.return.value.trim() ? fields.return.dataset.placeId || undefined : undefined,
        originPin: editPins.origin || undefined, destinationPin: editPins.destination || undefined,
        returnPin: roundTrip && fields.return.value.trim() ? editPins.return || undefined : undefined,
        contactEmail: document.querySelector('#edit-email').value.trim() || undefined,
        contactPhone: document.querySelector('#edit-phone').value.trim() || undefined,
        departureDate: fields.date.value, departureTime: fields.time.value, roundTrip,
        waitMinutes: roundTrip ? wait + 60 : 0, revision: quote.revision }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 422) {
        document.querySelector('#edit-contact').hidden = false;
        editStatus.textContent = result.error || 'Dejanos un correo o celular para recibir el precio manual.';
        document.querySelector('#edit-contact').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }
      throw new Error(result.error || 'No pudimos guardar los cambios.');
    }
    render(result.data);
    actionStatus.textContent = 'Cambios guardados. Ya podés compartir la cotización actualizada.';
    view.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    editStatus.textContent = error instanceof TypeError ? 'No pudimos conectar. Revisá tu conexión e intentá de nuevo.' : error.message;
    if (error.message.includes('Verificá')) { publicSession = null; sessionExpires = 0; }
  } finally { button.disabled = false; }
});
