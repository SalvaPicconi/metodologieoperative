// Video con soste: a un tempo stabilito il video si ferma e porta alla domanda; il pulsante lo fa ripartire.
// I link «Rivedi» riportano al punto giusto. Non salva nulla: le risposte restano in assets/autoapprendimento.js.
(() => {
  const vistaDocente = new URLSearchParams(location.search).has('docente');
  const tutti = Array.from(document.querySelectorAll('.video-uda video, .audio-uda audio'));
  const dolce = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  // Un solo video alla volta.
  tutti.forEach(media => media.addEventListener('play', () => {
    tutti.forEach(altro => { if (altro !== media) altro.pause(); });
  }));

  function esciDaSchermoIntero(video) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen();
  }

  document.querySelectorAll('video[data-sosta]').forEach(video => {
    const quando = Number(video.dataset.sosta);
    const domanda = document.getElementById(video.dataset.sostaDomanda);
    if (!quando || !domanda || vistaDocente) return;
    const riga = domanda.querySelector('.riprendi');
    let precedente = 0;
    let fatta = false;
    video.addEventListener('timeupdate', () => {
      const ora = video.currentTime;
      // Si ferma solo se il video arriva alla sosta scorrendo, non se si salta più avanti.
      if (!fatta && !video.seeking && precedente < quando && ora >= quando && ora - precedente < 2) {
        fatta = true;
        video.pause();
        esciDaSchermoIntero(video);
        riga.hidden = false;
        domanda.classList.add('in-sosta');
        domanda.tabIndex = -1;
        domanda.focus({ preventScroll: true });
        domanda.scrollIntoView({ behavior: dolce(), block: 'start' });
      }
      precedente = ora;
    });
    riga.querySelector('button').addEventListener('click', () => {
      domanda.classList.remove('in-sosta');
      riga.hidden = true;
      video.scrollIntoView({ behavior: dolce(), block: 'center' });
      video.play().catch(() => {});
    });
  });

  document.querySelectorAll('a[data-vai]').forEach(link => link.addEventListener('click', event => {
    const video = document.querySelector('#v-' + link.dataset.vai + ' video');
    if (!video) return;
    event.preventDefault();
    const secondi = Number(link.dataset.secondi) || 0;
    const parti = () => { video.currentTime = secondi; video.play().catch(() => {}); };
    video.scrollIntoView({ behavior: dolce(), block: 'center' });
    if (video.readyState >= 1) parti();
    else { video.addEventListener('loadedmetadata', parti, { once: true }); video.preload = 'metadata'; video.load(); }
  }));

  // Quando si chiude una risposta del bivio, il suo video si ferma.
  document.querySelectorAll('[data-da-capo]').forEach(bottone => bottone.addEventListener('click', () => {
    bottone.closest('.scopri-attiva').querySelectorAll('video').forEach(video => video.pause());
  }));

  // La prima ipotesi resta visibile accanto alla proposta finale.
  document.querySelectorAll('[data-specchio]').forEach(riquadro => {
    const campo = document.getElementById(riquadro.dataset.specchio);
    const mostra = () => {
      riquadro.querySelector('blockquote').textContent = campo.value;
      riquadro.hidden = !campo.value.trim();
    };
    campo.addEventListener('input', mostra);
    window.addEventListener('mo:progress-restored', () => setTimeout(mostra, 0));
    mostra();
  });
})();
