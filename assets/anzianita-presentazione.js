export function startPresentation(deck, { exploreOnMobile = true } = {}) {
  document.documentElement.classList.add('js');

  const slides = Array.from(deck.querySelectorAll('.slide'));
  const titles = slides.map(slide => slide.querySelector('h1, h2'));

  function slideTitle(index) {
    const copy = titles[index].cloneNode(true);
    copy.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith(' '));
    return copy.textContent.replace(/\s+/g, ' ').trim();
  }

  function slideFromHash() {
    const redirects = { '#esempio-spesa': '#welfare', '#una-settimana-dopo': '#caso-casa' };
    const anchor = redirects[location.hash] || location.hash;
    return Math.max(0, slides.findIndex(slide => `#${slide.id}` === anchor));
  }

  function updateSlideHash(index) {
    history.replaceState(null, '', `#${slides[index].id}`);
  }

  const presentation = slides.map((slide, index) => index).filter(index => !slides[index].classList.contains('study-only'));
  const reading = slides.map((slide, index) => index);

  function isExploring() {
    const mode = new URLSearchParams(location.search).get('vista');
    return mode === 'esplora' || (mode !== 'presenta' && (
      slides[slideFromHash()].classList.contains('study-only') || (exploreOnMobile && matchMedia('(max-width: 610px)').matches)
    ));
  }

  const previous = deck.querySelector('#prev');
  const next = deck.querySelector('#next');
  const counter = deck.querySelector('#counter');
  const progress = deck.querySelector('#progress');
  const progressFill = deck.querySelector('#progress-fill');
  const indexDialog = document.querySelector('#index-dialog');
  const indexList = indexDialog.querySelector('#index-list');
  const fullscreen = deck.querySelector('#fullscreen');
  const modeButton = deck.querySelector('#mode-button');
  const toolbar = deck.querySelector('.toolbar');
  const chapterLabel = deck.querySelector('#chapter-label');
  let exploring = isExploring();
  let current = slideFromHash();
  let lastPresented = presentation.includes(current) ? current : 0;

  const cue = deck.querySelector('#lesson-cue');
  const nextCue = deck.querySelector('#next-cue');
  const filter = indexDialog.querySelector('#activity-filter');
  const moments = slides.map(slide => {
    const panel = slide.querySelector('.pause, .task');
    if (!panel) return null;
    const label = panel.dataset.cue || panel.querySelector('b').textContent;
    return { panel, label, guided: panel.classList.contains('guided') };
  });

  const chapterNames = new Map([
    ['inizio', '01   Popolazione e società'],
    ['partecipazione', '02   Salute e autonomia'],
    ['sistema-welfare', '03   Welfare e servizi'],
    ['invecchiamento-attivo', '04   Politiche sociali'],
    ['conclusione', '05   Sintesi e laboratorio'],
    ['demografia-approfondimento', 'Letture e fonti']
  ]);
  const slideChapters = [];
  let chapterList;
  let chapterName;
  const indexButtons = slides.map((slide, index) => {
    if (chapterNames.has(slide.id)) {
      chapterName = chapterNames.get(slide.id);
      const title = document.createElement('h3');
      title.textContent = chapterName;
      chapterList = document.createElement('ul');
      indexList.append(title, chapterList);
    }
    slideChapters.push(chapterName);
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const number = presentation.indexOf(index) + 1;
    button.textContent = number ? number + '. ' + slideTitle(index) : slideTitle(index);
    const moment = moments[index];
    if (moment) {
      const tag = document.createElement('span');
      tag.className = moment.guided ? 'activity-tag guided' : 'activity-tag';
      tag.textContent = moment.label;
      button.append(tag);
    }
    button.addEventListener('click', () => {
      indexDialog.close();
      if (!presentation.includes(index) && !exploring) setMode(true, { persist: true });
      showSlide(index, { focusTitle: true });
    });
    item.append(button);
    chapterList.append(item);
    return button;
  });

  function filterIndex(active) {
    filter.setAttribute('aria-pressed', String(active));
    indexButtons.forEach((button, index) => {
      button.parentElement.hidden = active && !moments[index];
    });
    indexList.querySelectorAll('ul').forEach(list => {
      list.hidden = !list.querySelector('li:not([hidden])');
      list.previousElementSibling.hidden = list.hidden;
    });
  }
  filter.addEventListener('click', () => filterIndex(filter.getAttribute('aria-pressed') !== 'true'));

  cue.addEventListener('click', () => {
    const panel = moments[current]?.panel;
    if (!panel) return;
    panel.scrollIntoView({ block: 'center' });
    const field = slides[current].querySelector('.pause :is(input, select, textarea), .lab textarea');
    if (field) field.focus();
  });

  function updateControls() {
    const moment = moments[current];
    cue.hidden = !moment;
    if (moment) {
      cue.textContent = moment.label + ' ↓';
      cue.classList.toggle('guided', moment.guided);
      cue.setAttribute('aria-label', 'Vai alla consegna · ' + moment.label);
    }
    const upcoming = moments.findIndex((entry, index) => entry && index > current);
    nextCue.hidden = Boolean(moment) || upcoming < 0;
    if (!nextCue.hidden) nextCue.textContent = 'Alla slide ' + (upcoming + 1) + ' · ' + moments[upcoming].label;
    indexButtons.forEach((button, index) => {
      if (index === current) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    if (exploring) modeButton.textContent = presentation.includes(current) ? 'Presenta' : 'Torna alla lezione';
    modeButton.setAttribute('aria-label', modeButton.textContent);
    chapterLabel.textContent = slideChapters[current];
    chapterLabel.hidden = slides[current].id === 'inizio';
    const sequence = exploring ? reading : presentation;
    const position = sequence.indexOf(current);
    previous.disabled = position <= 0;
    next.disabled = position === sequence.length - 1;
    counter.textContent = `${position + 1} / ${sequence.length}`;
    progress.setAttribute('aria-valuemax', sequence.length);
    progress.setAttribute('aria-valuenow', position + 1);
    progressFill.style.width = `${((position + 1) / sequence.length) * 100}%`;
  }

  function fitProjection() {
    if (exploring || !window.innerHeight) return;
    const slide = slides[current];
    slide.classList.remove('tight', 'compact');
    if (window.innerWidth <= 860) return;
    const available = window.innerHeight - toolbar.offsetHeight - deck.querySelector('.deck-footer').offsetHeight;
    if (slide.offsetHeight > available + 1) slide.classList.add('tight');
    if (slide.offsetHeight > available + 1) slide.classList.add('compact');
  }
  window.addEventListener('resize', fitProjection);
  document.fonts?.ready.then(fitProjection);

  function showSlide(index, { focusTitle = false, updateHash = true } = {}) {
    current = index;
    if (!exploring) lastPresented = index;
    slides.forEach((slide, position) => {
      slide.hidden = !exploring && position !== current;
      slide.classList.toggle('enter', !exploring && position === current);
    });
    fitProjection();
    if (updateHash) updateSlideHash(current);
    if (exploring) slides[current].scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    updateControls();
    if (focusTitle) {
      titles[current].tabIndex = -1;
      titles[current].focus({ preventScroll: true });
    }
  }

  function setMode(value, { persist = false } = {}) {
    exploring = value;
    document.documentElement.classList.toggle('explore', exploring);
    modeButton.textContent = exploring ? 'Presenta' : 'Leggi e approfondisci';
    modeButton.setAttribute('aria-label', exploring ? 'Passa alla vista a slide' : 'Leggi e approfondisci');
    if (persist && location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.set('vista', exploring ? 'esplora' : 'presenta');
      history.replaceState(null, '', url);
    }
  }

  function selectFromHash() {
    const index = slideFromHash();
    if (!presentation.includes(index)) setMode(true);
    showSlide(index, { updateHash: false });
  }

  function currentInReading() {
    // Keep the last slide above the reading line, including when its details are open.
    const readingLine = toolbar.getBoundingClientRect().bottom + 28;
    return slides.findLastIndex(slide => slide.getBoundingClientRect().top <= readingLine);
  }

  modeButton.addEventListener('click', () => {
    if (exploring) {
      const visibleIndex = Math.max(0, currentInReading());
      current = presentation.includes(visibleIndex) ? visibleIndex : lastPresented;
    }
    setMode(!exploring, { persist: true });
    showSlide(current);
  });

  deck.querySelector('#index-button').addEventListener('click', () => {
    filterIndex(false);
    indexButtons.forEach((button, index) => {
      const note = slides[index].querySelector('.free-note textarea, .guided textarea');
      button.classList.toggle('has-notes', Boolean(note?.value.trim()));
    });
    indexDialog.showModal();
    indexButtons[current].focus();
  });

  window.addEventListener('scroll', () => {
    if (!exploring) return;
    const index = currentInReading();
    if (index >= 0 && index !== current) {
      current = index;
      updateControls();
    }
  }, { passive: true });

  function step(offset, focusTitle = false) {
    const index = presentation[presentation.indexOf(current) + offset];
    if (index !== undefined) showSlide(index, { focusTitle });
  }

  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  deck.querySelector('[data-next]').addEventListener('click', () => step(1, true));

  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      fullscreen.hidden = true;
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const label = document.fullscreenElement ? 'Esci da schermo intero' : 'Schermo intero';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label;
  });

  document.addEventListener('keydown', event => {
    if (exploring || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || indexDialog.open) return;
    if (event.target.closest('input, select, textarea, [contenteditable], .scenario')) return;
    const steps = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 };
    if (Object.hasOwn(steps, event.key)) {
      event.preventDefault();
      step(steps[event.key], true);
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      showSlide(event.key === 'Home' ? presentation[0] : presentation.at(-1), { focusTitle: true });
    }
  });

  window.addEventListener('hashchange', selectFromHash);
  setMode(exploring);
  selectFromHash();
}
