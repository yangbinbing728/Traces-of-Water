'use strict';

(() => {
  const reader = document.querySelector('#book-reader');
  const title = reader.querySelector('#reader-title');
  const stage = reader.querySelector('.reader-stage');
  const pages = reader.querySelector('.reader-pages');
  const position = reader.querySelector('.reader-position');
  const previous = reader.querySelector('.reader-prev');
  const next = reader.querySelector('.reader-next');
  const zoom = reader.querySelector('.reader-zoom');
  const twoPages = matchMedia('(min-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let edition;
  let opener;
  let page = 1;
  let activeTurn;
  let swipe;

  function pageSource(number) {
    const filename = `${String(number).padStart(2, '0')}.webp`;
    const url = new URL(filename, edition.cover);
    url.search = edition.cover.search;
    return url.href;
  }

  function spreadAt(number) {
    if (!twoPages.matches || number === 1 || number === edition.length) return [number, number];
    const left = number - number % 2;
    return [left, Math.min(left + 1, edition.length - 1)];
  }

  function showPages() {
    const [first, last] = spreadAt(page);
    const leaves = [];
    for (let number = first; number <= last; number++) {
      const image = new Image(1320, 1760);
      image.className = 'reader-page';
      image.alt = `${edition.title}, page ${number}`;
      image.draggable = false;
      image.src = pageSource(number);
      leaves.push(image);
    }
    pages.replaceChildren(...leaves);
    pages.classList.toggle('spread', first !== last);
    const pageLabel = first === last ? String(first) : `${first}–${last}`;
    position.value = `${pageLabel} / ${edition.length}`;
    previous.setAttribute('aria-disabled', String(first === 1));
    next.setAttribute('aria-disabled', String(last === edition.length));
    stage.scrollTo(0, 0);

    if (last < edition.length) {
      const [previewFirst, previewLast] = spreadAt(last + 1);
      for (let number = previewFirst; number <= previewLast; number++) {
        const preview = new Image();
        preview.fetchPriority = 'low';
        preview.src = pageSource(number);
      }
    }
  }

  function clearTurn() {
    if (!activeTurn) return;
    activeTurn.animation.cancel();
    activeTurn.image.remove();
    activeTurn = null;
  }

  function animateTurn(direction) {
    const leaf = direction > 0 ? pages.lastElementChild : pages.firstElementChild;
    const bounds = leaf.getBoundingClientRect();
    const viewport = stage.getBoundingClientRect();
    const image = leaf.cloneNode();
    image.className = 'reader-turn';
    image.alt = '';
    Object.assign(image.style, {
      left: `${bounds.left - viewport.left}px`,
      top: `${bounds.top - viewport.top}px`,
      width: `${bounds.width}px`,
      height: `${bounds.height}px`,
      transformOrigin: direction > 0 ? 'left center' : 'right center'
    });
    stage.append(image);
    const animation = image.animate([
      {transform: 'perspective(1500px) rotateY(0deg)', opacity: 1},
      {transform: `perspective(1500px) rotateY(${-direction * 89}deg)`, opacity: .25}
    ], {duration: 430, easing: 'cubic-bezier(.35, .07, .22, 1)', fill: 'both'});
    activeTurn = {image, animation};
    animation.onfinish = () => {
      if (activeTurn?.animation === animation) clearTurn();
    };
  }

  function turn(direction) {
    const [first, last] = spreadAt(page);
    const target = direction > 0 ? last + 1 : first - 1;
    if (target < 1 || target > edition.length) return;

    clearTurn();
    if (!reduced.matches && !stage.classList.contains('zoomed')) animateTurn(direction);
    page = target;
    showPages();
  }

  function setZoom(zoomed) {
    clearTurn();
    stage.classList.toggle('zoomed', zoomed);
    zoom.textContent = zoomed ? 'Zoom out' : 'Zoom in';
    stage.scrollTo(0, 0);
  }

  for (const button of document.querySelectorAll('.book-card')) {
    button.addEventListener('click', () => {
      opener = button;
      edition = {
        cover: new URL(button.querySelector('img').src),
        length: Number(button.dataset.pages),
        title: button.querySelector('.book-card-title').textContent
      };
      page = 1;
      title.textContent = edition.title;
      setZoom(false);
      showPages();
      reader.showModal();
    });
  }

  reader.querySelector('.reader-close').addEventListener('click', () => reader.close());
  reader.addEventListener('close', () => {
    clearTurn();
    swipe = null;
    opener.focus({preventScroll: true});
  });
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  zoom.addEventListener('click', () => setZoom(!stage.classList.contains('zoomed')));

  reader.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (stage.classList.contains('zoomed') && event.target === stage) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    turn(event.key === 'ArrowRight' ? 1 : -1);
  });

  pages.addEventListener('click', event => {
    if (stage.classList.contains('zoomed')) return;
    const bounds = pages.getBoundingClientRect();
    const leftHalf = event.clientX < bounds.left + bounds.width / 2;
    const forward = page === 1 || (page < edition.length && !leftHalf);
    turn(forward ? 1 : -1);
  });

  pages.addEventListener('touchstart', event => {
    swipe = !stage.classList.contains('zoomed') && event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  pages.addEventListener('touchcancel', () => { swipe = null; });
  pages.addEventListener('touchend', event => {
    if (!swipe) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipe.clientX;
    const dy = touch.clientY - swipe.clientY;
    swipe = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (event.cancelable) event.preventDefault();
    turn(dx < 0 ? 1 : -1);
  }, {passive: false});

  twoPages.addEventListener('change', () => {
    if (!reader.open) return;
    clearTurn();
    showPages();
  });
  addEventListener('resize', clearTurn);
  reduced.addEventListener('change', clearTurn);
})();
