import { startPresentation } from './anzianita-presentazione.js?v=20261212e';

export function mountStudentExercises(deck, exercises, areaUrl) {
  const slots = exercises.map(exercise =>
    deck.querySelector(`[data-exercise-slot="${CSS.escape(exercise.dataset.exercise)}"]`)
  );
  if (slots.some(slot => !slot)) return false;

  const courseLink = deck.querySelector('.course a');
  courseLink.href = areaUrl;
  courseLink.textContent = 'I miei lavori';

  deck.querySelectorAll('.checkpoint-time').forEach(time => {
    time.textContent = time.textContent.replace('Scheda studente · ', '');
  });

  slots.forEach((slot, position) => slot.append(exercises[position]));
  return true;
}

export function startStudentLesson(progress) {
  const launch = document.querySelector('#student-launch');
  const status = document.querySelector('#student-loading');
  const exercises = Array.from(document.querySelectorAll('#student-exercises [data-exercise]'));
  let lesson;
  let authorized = false;
  let started = false;

  function showLesson() {
    if (!lesson || !authorized || started) return;
    const { style, deck, index } = lesson;
    if (!mountStudentExercises(deck, exercises, launch.querySelector('a').href)) {
      status.textContent = 'La lezione è incompleta. Ricarica la pagina per riprovare.';
      return;
    }
    document.head.insertBefore(style, document.querySelector('#student-styles'));
    launch.hidden = true;
    launch.after(deck, index);
    startPresentation(deck, { exploreOnMobile: false });
    started = true;
  }

  window.addEventListener('mo:progress-restored', event => {
    const state = progress.statoProtetto()?.stato;
    const teacherReview = Boolean(window.MOCorrezioneDati && event.detail?.data);
    authorized = state === 'nuovo' || state === 'in_corso' || teacherReview;
    if (authorized) showLesson();
    else status.textContent = 'Entra da «I miei lavori» per aprire la lezione.';
  });

  window.addEventListener('mo:alunno-sessione-scaduta', () => {
    authorized = false;
    if (lesson?.index.open) lesson.index.close();
    if (lesson) lesson.deck.hidden = true;
    launch.hidden = false;
    status.textContent = 'Rientra da «I miei lavori» per riprendere la lezione.';
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });

  // Le due viste leggono le stesse slide. Solo questa pagina monta i campi e il salvataggio.
  fetch(new URL('anzianita-societa-welfare.html', location.href), { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.text();
    })
    .then(html => {
      const source = new DOMParser().parseFromString(html, 'text/html');
      const style = source.querySelector('#lesson-styles');
      const deck = source.querySelector('.deck');
      const index = source.querySelector('#index-dialog');
      if (!style || !deck || !index) throw new Error('Presentazione incompleta');
      lesson = { style, deck, index };
      showLesson();
    })
    .catch(error => {
      console.error('[Anzianità] Lezione non caricata:', error);
      status.textContent = 'Non riesco ad aprire le slide. Ricarica la pagina per riprovare.';
    });
}
