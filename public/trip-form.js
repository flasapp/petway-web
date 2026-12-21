const tripDialog = document.querySelector('#trip-dialog');

if (tripDialog) {
  const dialogTitle = tripDialog.querySelector('#trip-dialog-title');
  const dialogIntro = tripDialog.querySelector('.trip-dialog-head small');
  const form = tripDialog.querySelector('#trip-form');
  const origin = form.querySelector('#trip-origin');
  const destination = form.querySelector('#trip-destination');
  const departure = form.querySelector('#trip-departure');
  const roundTripChoices = [...form.querySelectorAll('input[name="roundTrip"]')];
  const roundTripError = form.querySelector('[data-roundtrip-error]');
  const waitField = form.querySelector('[data-wait-field]');
  const waitInput = form.querySelector('#trip-wait');
  const returnChoice = form.querySelector('[data-return-choice]');
  const returnOther = form.querySelector('#trip-return-other');
  const returnField = form.querySelector('[data-return-field]');
  const returnInput = form.querySelector('#trip-return');
  const emailOptIn = form.querySelector('#trip-email-opt-in');
  const emailField = form.querySelector('[data-email-field]');
  const emailInput = form.querySelector('#trip-email');
  const phoneField = form.querySelector('[data-phone-field]');
  const phoneInput = form.querySelector('#trip-phone');
  const contactIntro = form.querySelector('[data-contact-intro]');
  const contactError = form.querySelector('[data-contact-error]');
  const locationRecovery = form.querySelector('[data-location-recovery]');
  const locationHeading = locationRecovery.querySelector('h3');
  const locationMessage = locationRecovery.querySelector('[data-location-message]');
  const pinMapPanel = locationRecovery.querySelector('[data-pin-map-panel]');
  const pinMapElement = pinMapPanel.querySelector('[data-pin-map]');
  const pinInstructions = pinMapPanel.querySelector('[data-pin-instructions]');
  const pinStatus = pinMapPanel.querySelector('[data-pin-status]');
  const pinUse = pinMapPanel.querySelector('[data-pin-use]');
  const pinClose = pinMapPanel.querySelector('[data-pin-close]');
  const pinButtons = [...form.querySelectorAll('[data-pin-for]')];
  const result = tripDialog.querySelector('[data-trip-result]');
  const resultTitle = tripDialog.querySelector('[data-trip-result-title]');
  const emailResult = tripDialog.querySelector('[data-email-result]');
  const messagePreview = tripDialog.querySelector('[data-trip-message]');
  const summary = tripDialog.querySelector('[data-trip-summary]');
  const copyStatus = tripDialog.querySelector('[data-copy-status]');
  const copyButton = tripDialog.querySelector('[data-trip-copy]');
  const whatsappLink = tripDialog.querySelector('[data-trip-whatsapp]');
  const quoteViewLink = tripDialog.querySelector('[data-quote-view]');
  const editTripButton = tripDialog.querySelector('[data-trip-edit]');
  const fuelResult = tripDialog.querySelector('[data-fuel-result]');
  const routeMap = tripDialog.querySelector('[data-route-map]');
  const routeMapLink = routeMap.querySelector('[data-route-map-link]');
  const routeMapNote = routeMap.querySelector('[data-route-map-note]');
  const humanStatus = form.querySelector('[data-human-status]');
  const quoteButton = form.querySelector('button[type="submit"]');
  const quoteButtonLabel = quoteButton.textContent;
  const turnstileContainer = form.querySelector('[data-turnstile-widget]');
  const turnstileSiteKey = document.body.dataset.turnstileSiteKey;
  const backendApiUrl = document.body.dataset.backendApiUrl;
  const mapsBrowserApiKey = document.body.dataset.mapsBrowserApiKey;
  const enableMap = document.body.dataset.enableMap === 'true';
  const enableMessage = document.body.dataset.enableMessage === 'true';
  messagePreview.hidden = !enableMessage;
  let turnstileWidgetId;
  let publicSession = null;
  let humanVerifiedUntil = 0;
  let waitingToQuote = false;
  let waitingToQuoteTimer;
  const whatsappNumber = document.body.dataset.whatsappNumber;
  const includedWaitMinutes = 60;
  const dateFormatter = new Intl.DateTimeFormat('es-UY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const departurePicker = flatpickr(departure, {
    locale: flatpickr.l10ns.es,
    dateFormat: 'd/m/Y H:i',
    enableTime: true,
    time_24hr: true,
    disableMobile: true,
    static: true,
    closeOnSelect: false,
    monthSelectorType: 'static',
    minuteIncrement: 30,
    minDate: nextHalfHour(),
    onOpen: (_selectedDates, _dateString, instance) => instance.set('minDate', nextHalfHour()),
    onChange: (selectedDates) => {
      if (selectedDates.length) showInputError(departure, false);
      invalidatePreview();
    },
  });
  let opener = null;
  let dialogMotion = null;
  let dialogClosing = false;
  const moneyFormatter = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 });
  let estimateController = null;
  let registeredQuoteCode = null;
  let registeredQuotePending = false;
  let previewCache = null;
  let pendingReviewKey = null;
  let manualContactRequired = false;
  let draftIdempotencyKey = crypto.randomUUID();
  const pinByStop = { origin: null, destination: null, return: null };
  const stopInputs = { origin, destination, return: returnInput };
  let mapsPromise = null;
  let pinMap = null;
  let pinCircle = null;
  let pinTarget = null;
  let candidatePin = null;
  let activeLoader = null;
  const cancelPlaceSearches = [];
  function needsHumanCheck() {
    return !publicSession || Date.now() >= humanVerifiedUntil;
  }

  function setWaitingToQuote(waiting) {
    clearTimeout(waitingToQuoteTimer);
    waitingToQuote = waiting;
    quoteButton.disabled = waiting;
    quoteButton.textContent = waiting ? 'Cotizando viaje…' : manualContactRequired ? 'Enviar consulta' : quoteButtonLabel;
    if (waiting) {
      waitingToQuoteTimer = setTimeout(() => {
        requireHumanCheck('No pudimos preparar la cotización. Cerrá y volvé a abrir para reintentar.', false);
      }, 15000);
    }
  }

  function requireHumanCheck(message = '', reset = true) {
    publicSession = null;
    humanVerifiedUntil = 0;
    humanStatus.hidden = !message;
    humanStatus.textContent = message;
    if (message) setWaitingToQuote(false);
    if (reset && turnstileWidgetId !== undefined) window.turnstile.reset(turnstileWidgetId);
  }

  function renderHumanCheck() {
    if (!turnstileSiteKey || !backendApiUrl || turnstileSiteKey.startsWith('__') || backendApiUrl.startsWith('__')) {
      requireHumanCheck('No pudimos preparar la cotización. Podés consultar por WhatsApp.', false);
      return;
    }
    if (!window.turnstile || turnstileWidgetId !== undefined) return;
    turnstileWidgetId = window.turnstile.render(turnstileContainer, {
      sitekey: turnstileSiteKey,
      action: 'quote',
      callback: async (token) => {
        try {
          const response = await fetch(`${backendApiUrl}/public/verify-human`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
          });
          const body = await response.json();
          if (!response.ok) throw new Error(body.error);
          publicSession = body.session;
          humanVerifiedUntil = Date.now() + body.expiresIn * 1000;
          humanStatus.hidden = true;
          humanStatus.textContent = '';
          const pendingInput = [...form.querySelectorAll('[data-place-input]')]
            .find((input) => input.value.trim().length >= 4 && !input.dataset.placeId);
          pendingInput?.dispatchEvent(new Event('input'));
          if (waitingToQuote && tripDialog.open) {
            setWaitingToQuote(false);
            form.requestSubmit();
          }
        } catch (error) {
          const message = error instanceof TypeError
            ? 'No se pudo conectar con el backend. Cerrá y volvé a abrir para reintentar.'
            : 'No pudimos preparar la cotización. Cerrá y volvé a abrir para reintentar.';
          requireHumanCheck(message, false);
        }
      },
      'expired-callback': () => { if (needsHumanCheck()) requireHumanCheck(); },
      'error-callback': () => requireHumanCheck('No pudimos preparar la cotización. Podés consultar por WhatsApp.', false),
    });
  }
  if (turnstileSiteKey && !turnstileSiteKey.startsWith('__')) {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.addEventListener('load', () => { if (tripDialog.open) renderHumanCheck(); });
    script.addEventListener('error', () => requireHumanCheck('No pudimos preparar la cotización. Podés consultar por WhatsApp.', false));
    document.head.append(script);
  }

  form.querySelectorAll('[data-place-input]').forEach((input) => {
    const suggestions = input.nextElementSibling;
    let timer;
    let controller;
    let activeQuery;
    let sequence = 0;
    const cancelSearch = () => {
      clearTimeout(timer);
      controller?.abort();
      controller = null;
      sequence += 1;
      suggestions.hidden = true;
      suggestions.replaceChildren();
    };
    cancelPlaceSearches.push(cancelSearch);
    const search = async (query, current) => {
      const requestController = new AbortController();
      controller = requestController;
      activeQuery = query;
      try {
        const response = await fetch(`${backendApiUrl}/public/places?q=${encodeURIComponent(query)}`, { signal: requestController.signal, headers: { 'X-Public-Session': publicSession } });
        if (current !== sequence) return;
        if (response.status === 403 || response.status === 429) {
          const problem = await response.json();
          if (current !== sequence) return;
          if (response.status === 403) requireHumanCheck('No pudimos buscar direcciones. Intentá de nuevo o consultanos por WhatsApp.');
          else {
            humanStatus.hidden = false;
            humanStatus.textContent = `${problem.error} Intentá más tarde.`;
          }
          return;
        }
        if (!response.ok) return;
        const { suggestions: matches } = await response.json();
        if (current !== sequence || !matches.length) return;
        for (const match of matches) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = match.label;
          button.addEventListener('click', () => {
            cancelSearch();
            input.value = match.label;
            input.dataset.placeId = match.id;
            clearPinFor(input === origin ? 'origin' : input === destination ? 'destination' : 'return');
            invalidatePreview();
            showInputError(input, false);
            input.focus();
          });
          suggestions.append(button);
        }
        const attribution = document.createElement('img');
        attribution.src = 'https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-white3.png';
        attribution.alt = 'Con tecnología de Google';
        attribution.className = 'trip-google-attribution';
        suggestions.append(attribution);
        suggestions.hidden = false;
      } catch { /* La consulta manual sigue disponible. */ } finally {
        if (controller === requestController) {
          controller = null;
          activeQuery = null;
        }
      }
    };
    const queueSearch = (immediate = false) => {
      if (immediate && controller && activeQuery === input.value.trim()) return;
      cancelSearch();
      const query = input.value.trim();
      if (query.length < 4) return;
      if (needsHumanCheck()) {
        if (publicSession) requireHumanCheck();
        return;
      }
      const current = sequence;
      if (immediate) void search(query, current);
      else timer = setTimeout(() => { void search(query, current); }, 350);
    };
    input.addEventListener('input', () => {
      delete input.dataset.placeId;
      clearPinFor(input === origin ? 'origin' : input === destination ? 'destination' : 'return');
      invalidatePreview();
      queueSearch();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      const firstSuggestion = suggestions.hidden ? null : suggestions.querySelector('button');
      if (firstSuggestion) firstSuggestion.click();
      else if (!input.dataset.placeId) queueSearch(true);
    });
  });

  function stopEstimate() {
    estimateController?.abort();
    estimateController = null;
    activeLoader?.disconnect();
    activeLoader = null;
  }

  function setQuoteActionsPending(pending, blocked = false) {
    copyButton.hidden = pending || blocked || !enableMessage;
    whatsappLink.hidden = pending || blocked;
    quoteViewLink.hidden = pending || blocked || !quoteViewLink.href;
  }

  function setResultHeading(showingResult) {
    dialogTitle.textContent = showingResult ? 'Tu cotización' : 'Contanos el viaje';
    dialogIntro.hidden = showingResult;
  }

  function showLoader() {
    const loader = document.createElement('div');
    loader.className = 'trip-loader';
    loader.innerHTML = `
      <div class="trip-loader-heading">
        <strong>Estamos trazando tu recorrido</strong>
        <span>PetWay en camino</span>
      </div>
      <div class="trip-loader-scene" aria-hidden="true">
        <span class="trip-loader-sun"></span>
        <span class="trip-loader-pin trip-loader-pin-start"></span>
        <span class="trip-loader-pin trip-loader-pin-end"></span>
        <span class="trip-loader-road"><span class="trip-loader-trail" data-loader-trail></span></span>
        <span class="trip-loader-vehicle" data-loader-vehicle>
          <img class="trip-loader-dog" src="assets/perro-sonriente-recorte.png" alt="">
          <img class="trip-loader-truck" src="assets/camioneta-base.png" alt="">
        </span>
      </div>
      <p class="trip-loader-message" data-loader-message>Iniciando el cálculo…</p>
    `;
    fuelResult.replaceChildren(loader);
    const scene = loader.querySelector('.trip-loader-scene');
    const vehicle = loader.querySelector('[data-loader-vehicle]');
    const trail = loader.querySelector('[data-loader-trail]');
    const message = loader.querySelector('[data-loader-message]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let reportedPercent = 0;
    let visiblePercent = 0;
    let finishing = false;
    const startedAt = performance.now();
    let lastFrameTime = startedAt;
    let frameId = null;
    let finishResolve = null;
    let finishSignal = null;
    const positionVehicle = () => {
      const travel = Math.max(0, scene.clientWidth - vehicle.offsetWidth - 32);
      vehicle.style.transform = `translateX(${travel * visiblePercent / 100}px)`;
      trail.style.transform = `scaleX(${visiblePercent / 100})`;
    };
    const completeFinish = () => {
      if (!finishResolve) return;
      finishSignal?.removeEventListener('abort', completeFinish);
      const resolve = finishResolve;
      finishResolve = null;
      finishSignal = null;
      resolve();
    };
    const animate = (time) => {
      const elapsed = time - startedAt;
      // Avanza mientras la solicitud está en curso, incluso entre eventos del servidor.
      const automaticPercent = 95 * (1 - Math.exp(-elapsed / 12000));
      const targetPercent = finishing ? 100 : Math.max(reportedPercent, automaticPercent);
      // Limitar cada cuadro evita saltos tras volver a una pestaña en segundo plano.
      const frameDuration = Math.min(32, Math.max(0, time - lastFrameTime));
      visiblePercent = Math.min(targetPercent, visiblePercent + frameDuration / (reducedMotion ? 40 : 20));
      lastFrameTime = time;
      positionVehicle();
      if (finishing && elapsed >= 2000 && visiblePercent >= 100) {
        frameId = null;
        completeFinish();
        return;
      }
      frameId = requestAnimationFrame(animate);
    };
    const resizeObserver = new ResizeObserver(positionVehicle);
    resizeObserver.observe(scene);
    positionVehicle();
    frameId = requestAnimationFrame(animate);
    return {
      update(event) {
        const percent = Number(event.percent) || 0;
        reportedPercent = Math.max(reportedPercent, Math.min(95, percent));
        message.textContent = percent < 25 ? 'Ubicando origen y destino…'
          : percent < 75 ? 'Calculando el recorrido…' : 'Preparando tu cotización…';
      },
      finish(signal) {
        if (signal.aborted) return Promise.resolve();
        return new Promise((resolve) => {
          finishResolve = resolve;
          finishSignal = signal;
          signal.addEventListener('abort', completeFinish, { once: true });
          finishing = true;
          message.textContent = 'Llegando al destino…';
        });
      },
      disconnect() {
        if (frameId !== null) cancelAnimationFrame(frameId);
        resizeObserver.disconnect();
        completeFinish();
      },
    };
  }

  function showFuel(data, travelDate) {
    fuelResult.replaceChildren();
    const quote = document.createElement('div');
    quote.className = 'trip-quote';
    const price = document.createElement('section');
    price.className = 'trip-quote-price';
    const priceTitle = document.createElement('h4');
    const basePrice = data.sale?.priceUYU;
    const followerPrice = data.followerPriceUYU;
    priceTitle.textContent = data.sale ? 'Precio estimado del viaje' : 'Precio del viaje';
    price.append(priceTitle);
    if (Number.isFinite(basePrice)) {
      const regularOption = document.createElement('div');
      regularOption.className = 'trip-quote-option';
      const regularLabel = document.createElement('span');
      regularLabel.textContent = 'Precio regular';
      const regularValue = document.createElement('strong');
      regularValue.textContent = `UYU ${moneyFormatter.format(basePrice)}`;
      regularOption.append(regularLabel, regularValue);
      const followerOption = document.createElement('div');
      followerOption.className = 'trip-quote-option trip-quote-option-follower';
      const followerLabel = document.createElement('span');
      followerLabel.textContent = 'Si seguís a @petway.uy · 10% menos en el servicio';
      const followerValue = document.createElement('strong');
      followerValue.textContent = `UYU ${moneyFormatter.format(followerPrice)}`;
      followerOption.append(followerLabel, followerValue);
      price.append(regularOption, followerOption);
      if (data.validUntil) {
        const validity = document.createElement('small');
        validity.className = 'trip-quote-validity';
        validity.textContent = `La cotización es válida hasta el ${new Intl.DateTimeFormat('es-UY', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Montevideo' }).format(new Date(data.validUntil))}. Sujeta a disponibilidad.`;
        price.append(validity);
      }
    } else {
      const priceValue = document.createElement('strong');
      priceValue.textContent = 'A confirmar';
      const discountNote = document.createElement('span');
      discountNote.className = 'trip-quote-discount';
      discountNote.textContent = 'Si seguís a @petway.uy, tenés 10% de descuento en el servicio que confirmemos.';
      price.append(priceValue, discountNote);
    }
    quote.append(price);

    const route = document.createElement('section');
    route.className = 'trip-quote-route';
    const routeTitle = document.createElement('h4');
    routeTitle.textContent = 'Tu trayecto';
    route.append(routeTitle);
    if (!enableMessage) {
      const travelDateLine = document.createElement('small');
      travelDateLine.className = 'trip-quote-departure';
      travelDateLine.textContent = `Salida: ${formatDate(travelDate)} a las ${flatpickr.formatDate(travelDate, 'H:i')}`;
      route.append(travelDateLine);
    }
    const stops = document.createElement('ol');
    stops.className = 'trip-quote-stops';
    const customerStops = [origin.value.trim(), destination.value.trim()];
    if (data.roundTrip) customerStops.push(returnOther.checked ? returnInput.value.trim() : origin.value.trim());
    for (const [index, address] of customerStops.entries()) {
      const stop = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = index === 0 ? 'Origen' : index === 1 ? 'Destino' : 'Final de la vuelta';
      const place = document.createElement('strong');
      place.textContent = address;
      stop.append(label, place);
      stops.append(stop);
    }
    route.append(stops);
    quote.append(route);

    const includes = document.createElement('section');
    includes.className = 'trip-quote-includes';
    const includesTitle = document.createElement('h4');
    includesTitle.textContent = 'Este viaje incluye';
    const includedList = document.createElement('ul');
    const items = [data.roundTrip ? 'Ida y vuelta' : 'Traslado de ida', 'Hasta 2 perros y 2 gatos'];
    if (data.tollsIncluded) items.push('Peajes del recorrido');
    const extraWaitMinutes = Math.max(0, data.wait.requestedMinutes - includedWaitMinutes);
    if (data.roundTrip) items.push(`60 minutos de espera${extraWaitMinutes ? ` y ${extraWaitMinutes} minutos adicionales` : ''}`);
    for (const item of items) {
      const line = document.createElement('li');
      line.textContent = item;
      includedList.append(line);
    }
    includes.append(includesTitle, includedList);
    quote.append(includes);
    fuelResult.append(quote);
    showRouteMap(data);
  }

  function showRouteMap(data) {
    if (!enableMap || !data.mapUrl) return;
    routeMapLink.href = data.mapUrl;
    routeMapNote.textContent = data.roundTrip
      ? 'Google Maps abre el recorrido de ida y vuelta en otra pestaña.'
      : 'Google Maps abre el recorrido entre las direcciones indicadas en otra pestaña.';
    routeMap.hidden = false;
  }

  function formatDate(date) {
    const text = dateFormatter.format(date);
    return text[0].toUpperCase() + text.slice(1);
  }

  function nextHalfHour() {
    const date = new Date();
    date.setSeconds(0, 0);
    date.setMinutes(date.getMinutes() + (30 - date.getMinutes() % 30) % 30);
    if (date.getTime() < Date.now()) date.setMinutes(date.getMinutes() + 30);
    return date;
  }

  function showInputError(input, invalid) {
    const message = form.querySelector(`#${input.id}-error`);
    message.hidden = !invalid;
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function syncContactFields() {
    contactIntro.hidden = !manualContactRequired;
    emailField.hidden = !manualContactRequired && !emailOptIn.checked;
    phoneField.hidden = !manualContactRequired;
    emailInput.required = emailOptIn.checked;
    quoteButton.textContent = manualContactRequired ? 'Enviar consulta' : quoteButtonLabel;
    if (!manualContactRequired) contactError.hidden = true;
  }

  function clearPinFor(name) {
    pinByStop[name] = null;
    const button = pinButtons.find((item) => item.dataset.pinFor === name);
    if (button) button.textContent = 'Marcar ' + (name === 'origin' ? 'origen' : name === 'destination' ? 'destino' : 'final de vuelta') + ' en el mapa';
  }

  function clearLocationFeedback() {
    locationRecovery.hidden = true;
    pinMapPanel.hidden = true;
    pinButtons.forEach((button) => { button.hidden = true; });
  }

  function invalidatePreview() {
    previewCache = null;
    pendingReviewKey = null;
    clearLocationFeedback();
    manualContactRequired = false;
    syncContactFields();
  }

  function showLocationFeedback(preview) {
    const labels = { origin: 'origen', destination: 'destino', return: 'final de la vuelta' };
    let unresolved = 0;
    for (const [name, input] of Object.entries(stopInputs)) {
      const stop = preview.stops?.[name];
      const button = pinButtons.find((item) => item.dataset.pinFor === name);
      if (!stop || stop.status === 'verified') {
        if (button) button.hidden = true;
        continue;
      }
      unresolved += 1;
      const message = form.querySelector('#' + input.id + '-error');
      message.textContent = stop.status === 'ambiguous'
        ? 'Encontramos varios lugares posibles para ' + labels[name] + '. Elegí una sugerencia, corregí el texto o marcá un punto.'
        : stop.status === 'service_error'
          ? 'No pudimos verificar ' + labels[name] + ' ahora. Podés marcar un punto o pedir revisión manual.'
          : 'No encontramos ' + labels[name] + '. Corregí el texto, elegí una sugerencia o marcá un punto.';
      showInputError(input, true);
      if (button) button.hidden = false;
    }
    locationRecovery.hidden = false;
    locationHeading.textContent = unresolved ? 'Necesitamos ubicar mejor el recorrido' : 'Vamos a revisar el precio';
    locationMessage.textContent = unresolved
      ? 'Podés corregir los puntos indicados, marcarlos en el mapa o enviarnos el viaje para calcularlo manualmente.'
      : preview.pricing?.note || 'Este viaje requiere una cotización manual.';
    manualContactRequired = true;
    syncContactFields();
  }

  function loadMaps() {
    if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
    if (!mapsBrowserApiKey || mapsBrowserApiKey.startsWith('__')) {
      return Promise.reject(new Error('El mapa no está disponible ahora. Podés pedir la cotización manual.'));
    }
    if (mapsPromise) return mapsPromise;
    mapsPromise = new Promise((resolve, reject) => {
      const callback = 'petwayPinMapReady';
      const script = document.createElement('script');
      let finished = false;
      const finish = (error) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        delete window[callback];
        if (error) reject(error);
        else resolve(window.google.maps);
      };
      const timer = setTimeout(() => finish(new Error('El mapa tardó demasiado. Podés pedir la cotización manual.')), 15000);
      window[callback] = () => finish();
      script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(mapsBrowserApiKey) + '&v=weekly&loading=async&callback=' + callback;
      script.async = true;
      script.onerror = () => finish(new Error('No pudimos abrir el mapa. Podés pedir la cotización manual.'));
      document.head.append(script);
    }).catch((error) => { mapsPromise = null; throw error; });
    return mapsPromise;
  }

  async function openPinMap(name) {
    pinTarget = name;
    candidatePin = pinByStop[name];
    pinMapPanel.hidden = false;
    pinUse.disabled = !candidatePin;
    pinInstructions.textContent = 'Marcá en el mapa el ' + (name === 'origin' ? 'origen' : name === 'destination' ? 'destino' : 'final de la vuelta') + ' del viaje.';
    pinStatus.textContent = 'Cargando mapa…';
    try {
      const maps = await loadMaps();
      if (pinTarget !== name || pinMapPanel.hidden) return;
      if (!pinMap) {
        pinMap = new maps.Map(pinMapElement, { center: { lat: -32.8, lng: -56.2 }, zoom: 6, mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
        pinMap.addListener('click', (event) => {
          candidatePin = { lat: event.latLng.lat(), lng: event.latLng.lng() };
          pinUse.disabled = false;
          pinStatus.textContent = 'Punto marcado. Elegí “Usar este punto” para continuar.';
          if (pinCircle) pinCircle.setMap(null);
          pinCircle = new maps.Circle({ map: pinMap, center: candidatePin, radius: 130, strokeColor: '#27664b', fillColor: '#4acb7a', fillOpacity: 0.35 });
        });
      }
      if (candidatePin) {
        pinMap.setCenter(candidatePin);
        pinMap.setZoom(13);
        if (pinCircle) pinCircle.setMap(null);
        pinCircle = new maps.Circle({ map: pinMap, center: candidatePin, radius: 130, strokeColor: '#27664b', fillColor: '#4acb7a', fillOpacity: 0.35 });
      } else if (pinCircle) {
        pinCircle.setMap(null);
        pinCircle = null;
      }
      pinStatus.textContent = candidatePin ? 'Punto marcado. Podés moverlo tocando el mapa.' : 'Tocá el mapa para elegir el punto.';
      maps.event.trigger(pinMap, 'resize');
    } catch (error) {
      pinStatus.textContent = error.message;
    }
  }

  pinButtons.forEach((button) => button.addEventListener('click', () => { void openPinMap(button.dataset.pinFor); }));
  pinClose.addEventListener('click', () => { pinMapPanel.hidden = true; pinTarget = null; });
  pinUse.addEventListener('click', () => {
    if (!pinTarget || !candidatePin) return;
    pinByStop[pinTarget] = candidatePin;
    const input = stopInputs[pinTarget];
    delete input.dataset.placeId;
    showInputError(input, false);
    invalidatePreview();
    pinTarget = null;
    input.focus();
  });

  function resetForm() {
    stopEstimate();
    cancelPlaceSearches.forEach((cancel) => cancel());
    form.reset();
    departurePicker.clear();
    departurePicker.set('minDate', nextHalfHour());
    departurePicker.close();
    roundTripError.hidden = true;
    roundTripChoices.forEach((choice) => choice.removeAttribute('aria-invalid'));
    [origin, destination, departure, waitInput, returnInput, emailInput, phoneInput].forEach((input) => showInputError(input, false));
    form.querySelectorAll('[data-place-input]').forEach((input) => {
      delete input.dataset.placeId;
      input.nextElementSibling.hidden = true;
      input.nextElementSibling.replaceChildren();
    });
    waitField.hidden = true;
    waitInput.required = false;
    returnChoice.hidden = true;
    returnField.hidden = true;
    returnOther.checked = false;
    returnInput.required = false;
    emailField.hidden = true;
    phoneField.hidden = true;
    contactIntro.hidden = true;
    contactError.hidden = true;
    emailInput.required = false;
    for (const name of Object.keys(pinByStop)) clearPinFor(name);
    clearLocationFeedback();
    previewCache = null;
    pendingReviewKey = null;
    manualContactRequired = false;
    draftIdempotencyKey = crypto.randomUUID();
    registeredQuoteCode = null;
    registeredQuotePending = false;
    editTripButton.textContent = 'Cambiar datos y volver a cotizar';
    emailResult.hidden = true;
    emailResult.textContent = '';
    emailResult.classList.remove('is-error');
    form.hidden = false;
    result.hidden = true;
    setResultHeading(false);
    copyStatus.textContent = '';
    fuelResult.replaceChildren();
    setQuoteActionsPending(false);
    quoteViewLink.removeAttribute('href');
    quoteViewLink.hidden = true;
    setWaitingToQuote(false);
    routeMap.hidden = true;
    routeMapLink.removeAttribute('href');
    if (needsHumanCheck()) requireHumanCheck();
    else {
      humanStatus.hidden = true;
      humanStatus.textContent = '';
    }
  }

  function buttonToDialogTransform() {
    const buttonRect = opener?.getBoundingClientRect();
    const dialogRect = tripDialog.getBoundingClientRect();
    if (!buttonRect?.width || !dialogRect.width) return 'scale(.9)';
    const x = buttonRect.left + buttonRect.width / 2 - dialogRect.left - dialogRect.width / 2;
    const y = buttonRect.top + buttonRect.height / 2 - dialogRect.top - dialogRect.height / 2;
    const scale = Math.max(.24, Math.min(.55, buttonRect.width / dialogRect.width));
    return `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  }

  function prefersReducedDialogMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animateDialog(keyframes, duration, easing) {
    if (!tripDialog.animate) return Promise.resolve();
    tripDialog.style.willChange = 'transform, opacity';
    const motion = tripDialog.animate(keyframes, { duration, easing, fill: 'both' });
    dialogMotion = motion;
    return motion.finished.catch(() => {}).finally(() => {
      if (dialogMotion === motion) {
        motion.cancel();
        dialogMotion = null;
        tripDialog.style.willChange = '';
      }
    });
  }

  function closeTripDialog() {
    if (!tripDialog.open || dialogClosing) return;
    dialogClosing = true;
    const reducedMotion = prefersReducedDialogMotion();
    const currentTransform = getComputedStyle(tripDialog).transform;
    const currentOpacity = getComputedStyle(tripDialog).opacity;
    dialogMotion?.cancel();
    tripDialog.classList.add('is-closing');
    const keyframes = reducedMotion
      ? [{ opacity: currentOpacity }, { opacity: 0 }]
      : [
        { transform: currentTransform, opacity: currentOpacity },
        { transform: buttonToDialogTransform(), opacity: 0 },
      ];
    animateDialog(keyframes, reducedMotion ? 130 : 230, 'cubic-bezier(.4, 0, 1, 1)')
      .then(() => { if (tripDialog.open) tripDialog.close(); });
  }

  document.querySelectorAll('[data-trip-open]').forEach((button) => {
    button.addEventListener('click', () => {
      opener = button;
      resetForm();
      tripDialog.showModal();
      renderHumanCheck();
      const reducedMotion = prefersReducedDialogMotion();
      const keyframes = reducedMotion
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
          { transform: buttonToDialogTransform(), opacity: 0 },
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
        ];
      animateDialog(keyframes, reducedMotion ? 170 : 480, 'cubic-bezier(.16, 1, .3, 1)');
      origin.focus({ preventScroll: true });
    });
  });
  if (window.location.hash === '#cotizar') {
    document.querySelector('[data-trip-open]')?.click();
  }

  tripDialog.querySelector('[data-trip-close]').addEventListener('click', closeTripDialog);
  tripDialog.addEventListener('click', (event) => {
    if (event.target === tripDialog) closeTripDialog();
  });
  tripDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTripDialog();
  });
  tripDialog.addEventListener('close', () => {
    dialogMotion?.cancel();
    dialogMotion = null;
    dialogClosing = false;
    tripDialog.classList.remove('is-closing');
    tripDialog.style.willChange = '';
    stopEstimate();
    setWaitingToQuote(false);
    cancelPlaceSearches.forEach((cancel) => cancel());
    opener?.focus();
  });

  roundTripChoices.forEach((choice) => {
    choice.addEventListener('change', () => {
      invalidatePreview();
      const needsWait = choice.value === 'yes' && choice.checked;
      waitField.hidden = !needsWait;
      returnChoice.hidden = !needsWait;
      returnField.hidden = !needsWait || !returnOther.checked;
      waitInput.required = needsWait;
      if (!needsWait) waitInput.value = '0';
      showInputError(waitInput, false);
      roundTripError.hidden = true;
      roundTripChoices.forEach((radio) => radio.removeAttribute('aria-invalid'));
    });
  });

  returnOther.addEventListener('change', () => {
    invalidatePreview();
    clearPinFor('return');
    returnField.hidden = !returnOther.checked;
    returnInput.required = returnOther.checked;
    if (!returnOther.checked) {
      returnInput.value = '';
      returnInput.dispatchEvent(new Event('input'));
    }
    showInputError(returnInput, false);
  });

  emailOptIn.addEventListener('change', () => {
    syncContactFields();
    if (!emailOptIn.checked && !manualContactRequired) {
      emailInput.value = '';
      showInputError(emailInput, false);
    } else emailInput.focus();
  });
  emailInput.addEventListener('input', () => { showInputError(emailInput, false); contactError.hidden = true; });
  phoneInput.addEventListener('input', () => { showInputError(phoneInput, false); contactError.hidden = true; });
  waitInput.addEventListener('input', invalidatePreview);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const roundTrip = roundTripChoices.find((choice) => choice.checked);
    let firstInvalid = null;
    for (const input of [origin, destination]) {
      const invalid = !input.value.trim();
      showInputError(input, invalid);
      if (invalid && !firstInvalid) firstInvalid = input;
    }
    const selectedDeparture = departurePicker.selectedDates[0];
    const invalidDeparture = !selectedDeparture || selectedDeparture < nextHalfHour() || selectedDeparture.getMinutes() % 30 !== 0;
    showInputError(departure, invalidDeparture);
    if (invalidDeparture && !firstInvalid) firstInvalid = departure;
    roundTripError.hidden = Boolean(roundTrip);
    if (!roundTrip) {
      roundTripChoices.forEach((radio) => radio.setAttribute('aria-invalid', 'true'));
      if (!firstInvalid) firstInvalid = roundTripChoices[0];
    }
    const extraWaitMinutes = Number(waitInput.value);
    const waitMinutes = includedWaitMinutes + extraWaitMinutes;
    const invalidWait = roundTrip?.value === 'yes' && (waitInput.value.trim() === '' || !Number.isSafeInteger(extraWaitMinutes) || extraWaitMinutes < 0 || extraWaitMinutes % 30 !== 0 || waitMinutes > Number.MAX_SAFE_INTEGER / 60);
    showInputError(waitInput, invalidWait);
    if (invalidWait && !firstInvalid) firstInvalid = waitInput;
    const invalidReturn = roundTrip?.value === 'yes' && returnOther.checked && !returnInput.value.trim();
    showInputError(returnInput, invalidReturn);
    if (invalidReturn && !firstInvalid) firstInvalid = returnInput;
    const requestedEmail = emailInput.value.trim();
    const invalidEmail = (emailOptIn.checked || requestedEmail) && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail) || !emailInput.checkValidity());
    showInputError(emailInput, invalidEmail);
    if (invalidEmail && !firstInvalid) firstInvalid = emailInput;
    const requestedPhone = phoneInput.value.trim();
    const phoneDigits = requestedPhone.replace(/\D/g, '');
    const invalidPhone = Boolean(requestedPhone) && (phoneDigits.length < 8 || phoneDigits.length > 15);
    showInputError(phoneInput, invalidPhone);
    if (invalidPhone && !firstInvalid) firstInvalid = phoneInput;
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    if (needsHumanCheck()) {
      if (publicSession || !humanStatus.hidden) requireHumanCheck();
      setWaitingToQuote(true);
      renderHumanCheck();
      return;
    }

    const routeBody = {
      originAddress: origin.value.trim(), destinationAddress: destination.value.trim(),
      returnAddress: roundTrip.value === 'yes' && returnOther.checked ? returnInput.value.trim() : undefined,
      originId: origin.dataset.placeId || undefined,
      destinationId: destination.dataset.placeId || undefined,
      returnId: roundTrip.value === 'yes' && returnOther.checked ? returnInput.dataset.placeId || undefined : undefined,
      originPin: pinByStop.origin || undefined,
      destinationPin: pinByStop.destination || undefined,
      returnPin: roundTrip.value === 'yes' && returnOther.checked ? pinByStop.return || undefined : undefined,
      departureDate: flatpickr.formatDate(selectedDeparture, 'Y-m-d'),
      departureTime: flatpickr.formatDate(selectedDeparture, 'H:i'),
      roundTrip: roundTrip.value === 'yes',
      waitMinutes: roundTrip.value === 'yes' ? waitMinutes : 0,
    };
    const routeFingerprint = JSON.stringify(routeBody);
    let preview = previewCache?.fingerprint === routeFingerprint && Date.now() - previewCache.createdAt < 240000
      ? previewCache.value : null;
    if (!preview) {
      const previewController = new AbortController();
      estimateController = previewController;
      quoteButton.disabled = true;
      quoteButton.textContent = 'Ubicando el viaje…';
      humanStatus.hidden = false;
      humanStatus.textContent = 'Estamos buscando los puntos del recorrido.';
      try {
        const response = await fetch(backendApiUrl + '/public/quote-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Public-Session': publicSession },
          signal: previewController.signal,
          body: JSON.stringify(routeBody),
        });
        const body = await response.json();
        if (!response.ok) throw Object.assign(new Error(body.error || 'No pudimos calcular el viaje.'), { status: response.status });
        preview = body;
        previewCache = { fingerprint: routeFingerprint, value: preview, createdAt: Date.now() };
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (error.status === 403) {
          requireHumanCheck('Necesitamos verificar de nuevo la solicitud.');
          return;
        }
        if (error.status && error.status < 500 && error.status !== 429) {
          humanStatus.textContent = error.message;
          return;
        }
        preview = { stops: {}, pricing: { status: 'pending', reason: 'service_error', note: 'No pudimos calcular el precio ahora. Vamos a revisarlo.' }, estimate: null };
        previewCache = { fingerprint: routeFingerprint, value: preview, createdAt: Date.now() };
      } finally {
        if (estimateController === previewController) estimateController = null;
        quoteButton.disabled = false;
        quoteButton.textContent = manualContactRequired ? 'Enviar consulta' : quoteButtonLabel;
        if (humanStatus.textContent === 'Estamos buscando los puntos del recorrido.') {
          humanStatus.hidden = true;
          humanStatus.textContent = '';
        }
      }
    }
    if (preview.pricing?.status !== 'priced') {
      if (pendingReviewKey !== routeFingerprint) {
        pendingReviewKey = routeFingerprint;
        showLocationFeedback(preview);
        locationRecovery.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }
      contactError.hidden = Boolean(requestedEmail || requestedPhone);
      if (!requestedEmail && !requestedPhone) {
        (emailField.hidden ? phoneInput : emailInput).focus();
        return;
      }
    }
    const quoteBody = {
      ...routeBody,
      contactEmail: requestedEmail || undefined,
      contactPhone: requestedPhone || undefined,
      quoteEmail: emailOptIn.checked ? requestedEmail : undefined,
      simulationToken: preview.simulationToken || undefined,
      idempotencyKey: draftIdempotencyKey,
    };

    const messageLines = [
      'Hola, hice esta cotización en la web. Quisiera coordinar el traslado.',
      `Origen: ${origin.value.trim()}`,
      `Destino: ${destination.value.trim()}`,
      `Salida: ${formatDate(selectedDeparture)} a las ${flatpickr.formatDate(selectedDeparture, 'H:i')}`,
      `Ida y vuelta: ${roundTrip.value === 'yes' ? 'Sí' : 'No'}`,
      ...(roundTrip.value === 'yes' ? [`Espera: 60 minutos incluidos${extraWaitMinutes ? ` + ${extraWaitMinutes} minutos extra` : ''}`] : []),
      ...(roundTrip.value === 'yes' && returnOther.checked ? [`Destino final de la vuelta: ${returnInput.value.trim()}`] : []),
    ];
    const updateSummary = (priceUYU, followerPrice, validUntil) => {
      summary.value = [
        ...messageLines,
        ...(Number.isFinite(priceUYU) ? [
          `Precio regular aproximado: UYU ${moneyFormatter.format(priceUYU)}.`,
          `Precio aproximado para seguidores de @petway.uy (10% menos en el servicio): UYU ${moneyFormatter.format(followerPrice)}.`,
          ...(validUntil ? [`La cotización es válida hasta el ${new Intl.DateTimeFormat('es-UY', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Montevideo' }).format(new Date(validUntil))}.`] : []),
        ] : ['Vi que ofrecen 10% de descuento para seguidores de @petway.uy.']),
        Number.isFinite(priceUYU)
          ? '¿Tienen disponibilidad para este viaje?'
          : '¿Tienen disponibilidad y cuánto cuesta este viaje?',
      ].join('\n');
      whatsappLink.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(summary.value)}`;
    };
    fuelResult.replaceChildren();
    routeMap.hidden = true;
    routeMapLink.removeAttribute('href');
    updateSummary();
    setQuoteActionsPending(false);
    copyStatus.textContent = '';
    form.hidden = true;
    result.hidden = false;
    setResultHeading(true);
    resultTitle.textContent = 'Calculando tu viaje';
    resultTitle.focus();
    stopEstimate();
    setQuoteActionsPending(true);
    const controller = new AbortController();
    let correctionRequired = false;
    estimateController = controller;
    activeLoader = showLoader();
    const loader = activeLoader;
    try {
      const response = await fetch(`${backendApiUrl}/public/quotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Public-Session': publicSession },
        signal: controller.signal,
        body: JSON.stringify(quoteBody),
      });
      const quote = await response.json();
      correctionRequired = Boolean(quote.correction_required);
      if (!response.ok) throw Object.assign(new Error(quote.error || 'No se pudo guardar la cotización.'), {
        status: response.status,
        retryAfter: response.headers.get('Retry-After'),
        stops: quote.stops,
        pricing: quote.pricing,
      });
      registeredQuoteCode = quote.code;
      registeredQuotePending = quote.pricing_method === 'pending';
      editTripButton.textContent = registeredQuotePending ? 'Corregir esta cotización' : 'Cambiar datos y volver a cotizar';
      draftIdempotencyKey = crypto.randomUUID();
      emailResult.hidden = !emailOptIn.checked;
      emailResult.classList.toggle('is-error', emailOptIn.checked && !quote.email_sent);
      emailResult.textContent = !emailOptIn.checked ? '' : quote.email_sent
        ? `Te enviamos la cotización a ${requestedEmail}.`
        : 'La cotización quedó creada, pero no pudimos enviar el mail. Podés abrirla desde el enlace de abajo.';
      quoteViewLink.href = `cotizacion.html?codigo=${encodeURIComponent(quote.code)}`;
      await loader.finish(controller.signal);
      if (!controller.signal.aborted) {
        const estimate = quote.estimate || { roundTrip: roundTrip.value === 'yes', wait: { requestedMinutes: roundTrip.value === 'yes' ? waitMinutes : 0 }, sale: null };
        estimate.followerPriceUYU = Number(quote.follower_price_uyu);
        estimate.validUntil = quote.valid_until;
        showFuel(estimate, selectedDeparture);
        updateSummary(estimate.sale?.priceUYU, estimate.followerPriceUYU, estimate.sale ? quote.valid_until : null);
        resultTitle.textContent = correctionRequired ? 'Revisá el horario' : estimate.sale ? 'Precio y recorrido' : 'Consulta registrada';
        if (correctionRequired) {
          const note = document.createElement('p');
          note.textContent = quote.pricing_note;
          fuelResult.prepend(note);
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        if (error.status === 403) {
          requireHumanCheck('No pudimos cotizar el viaje. Intentá de nuevo o consultanos por WhatsApp.');
          result.hidden = true;
          form.hidden = false;
          setResultHeading(false);
          origin.focus();
          return;
        }
        if (error.status === 422) {
          result.hidden = true;
          form.hidden = false;
          setResultHeading(false);
          pendingReviewKey = routeFingerprint;
          showLocationFeedback({ stops: error.stops || {}, pricing: error.pricing || { note: error.message } });
          contactError.hidden = false;
          contactError.textContent = error.message;
          return;
        }
        resultTitle.textContent = 'No pudimos confirmar la cotización';
        const retry = error.status === 429 && error.retryAfter ? ` Esperá ${error.retryAfter} segundos.` : '';
        fuelResult.textContent = `${error.message}${retry} Si querés, volvé a intentar o consultanos por WhatsApp.`;
      }
    } finally {
      if (estimateController === controller) {
        setQuoteActionsPending(false, correctionRequired);
        stopEstimate();
      }
    }
  });

  form.querySelectorAll('input[type="text"]:not(#trip-departure), #trip-wait').forEach((input) => {
    input.addEventListener('input', () => {
      if (input.value.trim()) showInputError(input, false);
    });
  });
  tripDialog.querySelector('[data-trip-edit]').addEventListener('click', () => {
    if (registeredQuoteCode && registeredQuotePending) {
      window.location.href = 'cotizacion.html?codigo=' + encodeURIComponent(registeredQuoteCode) + '#editar';
      return;
    }
    stopEstimate();
    result.hidden = true;
    form.hidden = false;
    setResultHeading(false);
    origin.focus();
  });
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(summary.value);
      copyStatus.textContent = 'Consulta copiada.';
    } catch {
      summary.focus();
      summary.select();
      copyStatus.textContent = 'Seleccionamos el texto para que puedas copiarlo.';
    }
  });
}
