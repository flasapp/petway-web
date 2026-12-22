const processSection = document.querySelector('.process');

if (processSection) {
  const pin = processSection.querySelector('.process-pin');
  const stepList = processSection.querySelector('.steps');
  const pawTrack = processSection.querySelector('.process-paw-track');
  const steps = [...stepList.querySelectorAll('li')];
  const markers = steps.map((step) => step.querySelector('.step-number'));
  const compact = window.matchMedia('(max-width: 540px)');

  let scrollStart = 0;
  let scrollEnd = 1;
  let axisCenters = [0, 0, 0];
  let middleThreshold = .5;
  let paws = [];
  let frame = 0;

  const clamp = (value) => Math.max(0, Math.min(1, value));

  function update() {
    frame = 0;
    if (document.documentElement.classList.contains('is-nav-scrolling')) return;

    let progress;
    let started;
    if (compact.matches) {
      const listTop = stepList.getBoundingClientRect().top;
      const guide = window.innerHeight * .65;
      const firstCenter = listTop + axisCenters[0];
      const lastCenter = listTop + axisCenters[2];
      progress = clamp((guide - firstCenter) / Math.max(1, lastCenter - firstCenter));
      started = firstCenter <= guide;
    } else {
      const travel = clamp((window.scrollY - scrollStart) / Math.max(1, scrollEnd - scrollStart));
      progress = clamp(travel / .82);
      started = window.scrollY >= scrollStart;
    }

    paws.forEach(({ node, threshold }) => node.classList.toggle('is-visible', started && progress >= threshold));
    steps.forEach((step, index) => {
      const threshold = index === 0 ? 0 : index === 1 ? middleThreshold : 1;
      step.classList.toggle('is-revealed', started && progress >= threshold - .001);
    });
  }

  function scheduleUpdate() {
    if (!frame) frame = window.requestAnimationFrame(update);
  }

  function renderPaws(centers) {
    pawTrack.replaceChildren();
    paws = [];
    const vertical = compact.matches;
    const length = axisCenters[2] - axisCenters[0];
    if (length <= 0) return;

    for (let segment = 0; segment < 2; segment += 1) {
      const gap = axisCenters[segment + 1] - axisCenters[segment];
      const inset = Math.min(42, gap / 4);
      const start = axisCenters[segment] + inset;
      const distance = gap - inset * 2;
      const count = Math.max(1, Math.round(distance / (vertical ? 30 : 42)));

      for (let index = 0; index < count; index += 1) {
        const along = start + distance * (index + .5) / count;
        const side = paws.length % 2 ? 1 : -1;
        const cross = vertical ? centers[segment].x : centers[segment].y;
        const node = document.createElement('span');
        node.className = 'process-paw';
        node.style.left = `${vertical ? cross + side * 6 : along}px`;
        node.style.top = `${vertical ? along : cross + side * 6}px`;
        node.style.setProperty('--paw-rotation', `${(vertical ? 180 : 90) + side * 12}deg`);
        pawTrack.append(node);
        paws.push({ node, threshold: (along - axisCenters[0]) / length });
      }
    }
  }

  function measure() {
    processSection.style.setProperty('--process-pin-height', `${pin.offsetHeight}px`);

    const centers = markers.map((marker, index) => ({
      x: steps[index].offsetLeft + marker.offsetLeft + marker.offsetWidth / 2,
      y: steps[index].offsetTop + marker.offsetTop + marker.offsetHeight / 2,
    }));
    axisCenters = centers.map((center) => compact.matches ? center.y : center.x);
    const length = axisCenters[2] - axisCenters[0];
    middleThreshold = length > 0 ? (axisCenters[1] - axisCenters[0]) / length : .5;
    renderPaws(centers);

    if (!compact.matches) {
      const top = processSection.getBoundingClientRect().top + window.scrollY;
      const stickyTop = parseFloat(getComputedStyle(pin).top) || 0;
      scrollStart = top - stickyTop;
      scrollEnd = scrollStart + Math.max(1, processSection.offsetHeight - pin.offsetHeight);
    }
    scheduleUpdate();
  }

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('petway:navigation-end', scheduleUpdate);
  window.addEventListener('resize', measure);
  compact.addEventListener('change', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(pin);

  processSection.classList.add('is-scroll-ready');
  measure();
}
