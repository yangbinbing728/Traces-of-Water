'use strict';

const photoStudies = {
  stain: {
    intro: 'Water leaves a dark edge where it dries into the paper.',
    scene: 'stains',
    stills: [
      {file: 'surface.jpg', caption: 'Residue on a dark surface', alt: 'Pale mineral traces on the edge of a dark surface'},
      {file: 'stains.png', caption: 'Paper study, detail', alt: 'Close view of overlapping water rings and pigment', crop: 'paper'}
    ]
  },
  footprint: {
    intro: 'A wet step stays visible for a moment after the foot has lifted.',
    scene: 'footprints',
    stills: [
      {file: 'footprints-snow.jpg', caption: 'Footprints in snow', alt: 'Several shoe prints crossing a thin layer of snow'},
      {file: 'footprints.jpg', caption: 'Concrete, detail', alt: 'Close view of a drying bare footprint on concrete', crop: 'concrete'}
    ]
  },
  tears: {
    intro: 'On glass, small drops gather until they are heavy enough to run.',
    scene: 'tears',
    stills: [
      {file: 'glass.jpg', caption: 'Condensation, detail', alt: 'Close view of narrow water trails across misted glass', crop: 'glass'},
      {file: 'drops.jpg', caption: 'Water on metal', alt: 'Light reflected in beads of water on brushed metal'}
    ]
  },
  rain: {
    intro: 'A drop lands, catches the light, and changes the surface beneath it.',
    scene: 'rain',
    stills: [
      {file: 'drops.jpg', caption: 'Beads of water, detail', alt: 'Close view of individual water drops on brushed metal', crop: 'metal'},
      {file: 'glass.jpg', caption: 'Water trails', alt: 'Tracks left by drops on a window'}
    ]
  }
};

function setupPortfolio(showPage) {
  const scroller = document.querySelector('#portfolio-scroll');
  const track = scroller.querySelector('.portfolio-track');
  const stage = track.querySelector('.portfolio-stage');
  const marquee = stage.querySelector('.portfolio-marquee');
  const marqueeToggle = marquee.querySelector('.marquee-toggle');
  const gallery = stage.querySelector('.portfolio-gallery');
  const grid = gallery.querySelector('.portfolio-grid');
  const slots = [...grid.querySelectorAll('.photo-slot')];
  const unfoldButton = track.querySelector('.unfold-photos');
  const work = document.querySelector('#work-scroll');
  const title = work.querySelector('#work-title');
  const intro = work.querySelector('#work-intro');
  const cover = work.querySelector('.work-cover');
  const stills = work.querySelector('.work-stills');
  const video = work.querySelector('video');
  const interactive = work.querySelector('.work-interactive');
  const clock = document.querySelector('#local-time');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrowLayout = matchMedia('(max-width: 700px)');
  let lastTile = null;
  let activeFlight = null;
  let spreadFrame = 0;

  function smoothstep(from, to, value) {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  }

  function updateSpread() {
    const distance = Math.max(1, track.offsetHeight - stage.offsetHeight);
    const progress = Math.min(1, Math.max(0, scroller.scrollTop / distance));
    const resting = reducedMotion.matches || progress === 1;
    const galleryWidth = gallery.clientWidth;
    const galleryHeight = gallery.clientHeight;
    const firstTileRatio = slots[0].offsetHeight / Math.max(1, slots[0].offsetWidth);
    const heroWidth = Math.min(galleryWidth * (narrowLayout.matches ? .78 : .64), galleryHeight / firstTileRatio, 680);
    const heroTop = Math.max(0, (galleryHeight - heroWidth * firstTileRatio) * .36);
    const gridLeft = grid.offsetLeft;
    const gridTop = grid.offsetTop;
    const positions = slots.map(slot => ({
      x: gridLeft + slot.offsetLeft,
      y: gridTop + slot.offsetTop,
      width: slot.offsetWidth
    }));

    slots.forEach((slot, index) => {
      const {x, y, width} = positions[index];
      const alpha = index === 0 || resting ? 1 : smoothstep(index * .075, .58 + index * .08, progress);
      const hidden = alpha < .4;
      if (hidden && slot.contains(document.activeElement)) scroller.focus({preventScroll: true});
      slot.inert = hidden;
      slot.setAttribute('aria-hidden', String(hidden));
      slot.style.opacity = String(alpha);

      if (resting || width === 0) {
        slot.style.transform = '';
        return;
      }

      const spread = smoothstep(index * .055, .88 + index * .04, progress);
      const scale = Math.max(1, heroWidth / width);
      const startX = (galleryWidth - width * scale) / 2 - x;
      const startY = heroTop - y + index * 14;
      const remaining = 1 - spread;
      slot.style.transform = `translate(${startX * remaining}px, ${startY * remaining}px) scale(${1 + (scale - 1) * remaining})`;
    });

    unfoldButton.hidden = reducedMotion.matches || progress >= .96;
    if (unfoldButton.hidden && document.activeElement === unfoldButton) scroller.focus({preventScroll: true});
  }

  function scheduleSpread() {
    if (spreadFrame) return;
    spreadFrame = requestAnimationFrame(() => {
      spreadFrame = 0;
      updateSpread();
    });
  }

  scroller.addEventListener('scroll', scheduleSpread, {passive: true});
  addEventListener('resize', scheduleSpread);
  reducedMotion.addEventListener('change', scheduleSpread);
  marqueeToggle.addEventListener('click', () => {
    const paused = marquee.classList.toggle('paused');
    marqueeToggle.setAttribute('aria-label', paused ? 'Resume scrolling text' : 'Pause scrolling text');
  });
  unfoldButton.addEventListener('click', () => {
    scroller.focus({preventScroll: true});
    scroller.scrollTo({
      top: track.offsetHeight - stage.offsetHeight,
      behavior: reducedMotion.matches ? 'auto' : 'smooth'
    });
  });

  function setStills(study) {
    stills.replaceChildren(...study.stills.map(still => {
      const figure = document.createElement('figure');
      const frame = document.createElement('div');
      frame.className = 'work-still-frame';
      if (still.crop) frame.dataset.crop = still.crop;
      const photo = new Image();
      photo.loading = 'lazy';
      photo.alt = still.alt;
      photo.src = 'assets/photos/' + still.file;
      frame.append(photo);
      const caption = document.createElement('figcaption');
      caption.textContent = still.caption;
      figure.append(frame, caption);
      return figure;
    }));
  }

  function finishFlight() {
    if (!activeFlight) return;
    const {animation, image} = activeFlight;
    activeFlight = null;
    animation.cancel();
    image.remove();
    cover.classList.remove('in-flight');
  }

  function moveCover(source, sourceRect) {
    const destination = cover.getBoundingClientRect();
    if (reducedMotion.matches || !cover.animate || !source.naturalWidth || !destination.width) return;

    const image = new Image();
    image.src = source.currentSrc || source.src;
    image.className = 'work-flight';
    image.alt = '';
    image.setAttribute('aria-hidden', 'true');
    const geometry = rect => ({
      left: rect.left + 'px',
      top: rect.top + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px'
    });
    Object.assign(image.style, geometry(sourceRect));
    document.body.append(image);
    cover.classList.add('in-flight');
    const animation = image.animate([geometry(sourceRect), geometry(destination)], {
      duration: 680,
      easing: 'cubic-bezier(.22,.76,.22,1)',
      fill: 'both'
    });
    activeFlight = {animation, image};
    animation.onfinish = () => {
      if (activeFlight?.animation === animation) finishFlight();
    };
  }

  function openStudy(tile) {
    finishFlight();
    lastTile = tile;
    const slug = tile.dataset.work;
    const study = photoStudies[slug];
    const source = tile.querySelector('img');
    const sourceRect = tile.querySelector('.photo-frame').getBoundingClientRect();
    title.textContent = tile.querySelector('.photo-title').textContent;
    intro.textContent = study.intro;
    cover.src = source.currentSrc || source.src;
    cover.alt = source.alt;
    setStills(study);
    video.poster = source.src;
    video.src = 'assets/motion/' + slug + '.mp4';
    interactive.dataset.scene = study.scene;
    showPage('work');
    work.scrollTop = 0;
    moveCover(source, sourceRect);
    title.focus({preventScroll: true});
  }

  for (const tile of grid.querySelectorAll('[data-work]')) {
    tile.addEventListener('click', () => openStudy(tile));
  }
  for (const back of work.querySelectorAll('.work-back')) {
    back.addEventListener('click', () => {
      showPage('home');
      lastTile?.focus({preventScroll: true});
    });
  }
  interactive.addEventListener('click', () => showPage(interactive.dataset.scene));
  addEventListener('resize', finishFlight);
  reducedMotion.addEventListener('change', finishFlight);

  function updateClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const time = hours + ':' + minutes;
    if (clock.dateTime === time) return;
    clock.textContent = time;
    clock.dateTime = time;
  }
  updateClock();
  setInterval(updateClock, 1000);
  updateSpread();

  return {
    pageChanged(name) {
      if (name !== 'work') {
        finishFlight();
        video.pause();
      }
      if (name === 'home') {
        updateSpread();
        scroller.focus({preventScroll: true});
      }
    }
  };
}
