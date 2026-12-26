// Video interattivi: a un tempo stabilito il video si ferma e la domanda compare sopra l’immagine, anche a schermo intero.
// Le domande stanno nel blocco JSON accanto al video. Quelle con «campo» sono gli esercizi della pagina: entrano nel
// video durante la sosta e poi tornano al loro posto, quindi si salvano come prima (assets/autoapprendimento.js).
// Le altre servono a ragionare e non si salvano.
(() => {
  const vistaDocente = new URLSearchParams(location.search).has('docente');
  const tutti = Array.from(document.querySelectorAll('.video-uda video, .audio-uda audio'));
  const dolce = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const CHIAVE_DOMANDE = 'mo-video-domande';

  // Un solo video alla volta.
  tutti.forEach(media => media.addEventListener('play', () => {
    tutti.forEach(altro => { if (altro !== media) altro.pause(); });
  }));

  function el(tag, attributi = {}, ...figli) {
    const nodo = document.createElement(tag);
    Object.entries(attributi).forEach(([nome, valore]) => {
      if (nome === 'testo') nodo.textContent = valore;
      else if (nome === 'clic') nodo.addEventListener('click', valore);
      else if (valore === true) nodo.setAttribute(nome, '');
      else if (valore !== false && valore !== null && valore !== undefined) nodo.setAttribute(nome, valore);
    });
    nodo.append(...figli.filter(Boolean));
    return nodo;
  }
  const bottone = (testo, clic, classe = 'vi-scelta') => el('button', { type: 'button', class: classe, testo, clic });

  let accese = true;
  try { accese = localStorage.getItem(CHIAVE_DOMANDE) !== 'no'; } catch { }

  function prepara(video) {
    const figura = video.closest('.video-uda');
    const blocco = figura.querySelector('script[data-domande-video]');
    if (!blocco || vistaDocente) return;
    const dati = JSON.parse(blocco.textContent);
    const soste = dati.soste || [];
    const facoltative = Boolean(dati.facoltative);
    const attive = () => !facoltative || accese;
    const fatte = new Set();
    const memoria = {};
    const ipotesiScelte = new Map();
    const domande = soste.filter(s => s.tipo !== 'percorso');
    let precedente = 0;
    let inSosta = null;

    // Cornice: video e domanda occupano lo stesso riquadro.
    const cornice = el('div', { class: 'vi' });
    video.before(cornice);
    const sopra = el('div', { class: 'vi-sopra', role: 'group', 'aria-label': 'Domanda nel video', tabindex: '-1', hidden: true });
    const chiudi = bottone('Riduci', () => schermoIntero(false), 'vi-chiudi');
    cornice.append(video, sopra, chiudi);
    video.setAttribute('controlslist', 'nofullscreen');

    const conto = el('span', { class: 'vi-conto', role: 'status' });
    const intero = bottone('Schermo intero', () => schermoIntero(true), 'azione-secondaria');
    const daCapo = bottone('Ricomincia', () => { fatte.clear(); ipotesiScelte.clear(); aggiorna(); if (!inSosta) vai(0); }, 'azione-secondaria');
    const barra = el('div', { class: 'vi-barra' }, conto, intero, daCapo);
    if (facoltative && soste.length) {
      const spunta = el('input', { type: 'checkbox', class: 'vi-spunta' });
      spunta.checked = accese;
      spunta.addEventListener('change', () => {
        accese = spunta.checked;
        try { localStorage.setItem(CHIAVE_DOMANDE, accese ? 'si' : 'no'); } catch { }
        document.dispatchEvent(new Event('mo:video-domande'));
      });
      document.addEventListener('mo:video-domande', () => { spunta.checked = accese; aggiorna(); });
      barra.prepend(el('label', { class: 'vi-interruttore' }, spunta, 'Domande nel video'));
    }
    cornice.after(barra);

    function aggiorna() {
      const n = domande.length;
      const risposte = domande.filter(s => fatte.has(soste.indexOf(s))).length;
      daCapo.hidden = !fatte.size || !attive();
      if (dati.bivio) conto.textContent = 'Alla fine scegli tu che cosa dire.';
      else if (!attive()) conto.textContent = 'Il video scorre senza fermarsi.';
      else conto.textContent = risposte ? 'Domande: ' + risposte + ' su ' + n : facoltative ? 'Sono ' + n + '.' : n + ' domande nel video';
    }

    // ---- Schermo intero: su iPhone il riquadro si allarga sulla pagina, perché lì non è disponibile per i riquadri.
    function schermoIntero(si) {
      if (si) {
        if (cornice.requestFullscreen) cornice.requestFullscreen().catch(() => pieno(true));
        else pieno(true);
      } else {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        pieno(false);
      }
    }
    function pieno(si) {
      cornice.classList.toggle('pieno', si);
      document.documentElement.classList.toggle('vi-fermo', si);
    }
    cornice.addEventListener('keydown', evento => {
      if (evento.key === 'Escape' && cornice.classList.contains('pieno')) pieno(false);
    });
    function esciDalVideoIntero() {
      if (document.fullscreenElement === video) document.exitFullscreen().catch(() => {});
      else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen();
    }

    function vai(secondi) {
      video.currentTime = secondi;
      precedente = secondi;
      video.play().catch(() => {});
    }
    function apri(...contenuto) {
      esciDalVideoIntero();
      video.controls = false;
      sopra.replaceChildren(...contenuto);
      sopra.hidden = false;
      cornice.classList.add('in-sosta');
      sopra.scrollTop = 0;
      sopra.focus({ preventScroll: true });
      if (!cornice.classList.contains('pieno') && !document.fullscreenElement) {
        const r = cornice.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) cornice.scrollIntoView({ behavior: dolce(), block: r.height > innerHeight ? 'start' : 'center' });
      }
    }
    function chiudiSopra() {
      if (inSosta?.rimetti) inSosta.rimetti();
      inSosta = null;
      sopra.hidden = true;
      sopra.replaceChildren();
      cornice.classList.remove('in-sosta');
      video.controls = true;
    }
    function continua() {
      fatte.add(inSosta.indice);
      chiudiSopra();
      aggiorna();
      video.play().catch(() => {});
      video.focus({ preventScroll: true });
    }
    function rivedi(secondi) { chiudiSopra(); vai(secondi); }

    // Dopo ogni riscontro il pulsante per andare avanti resta visibile, anche con la barra dell’alunno in basso.
    function mostraAzioni() { sopra.querySelector('.vi-azioni')?.scrollIntoView({ block: 'nearest', behavior: dolce() }); }

    // ---- Tipi di domanda
    function scheda(sosta) {
      const esito = el('p', { class: 'vi-esito', role: 'status' });
      const avanti = bottone('Salta', continua, 'vi-avanti');
      const indietro = bottone('Rivedi', () => rivedi(sosta.da), 'vi-indietro');
      const corpo = el('div', { class: 'vi-corpo' });
      const carta = el('div', { class: 'vi-carta' }, el('p', { class: 'vi-domanda', testo: sosta.domanda }), corpo, esito,
        el('div', { class: 'vi-azioni' }, avanti, sosta.da === undefined ? null : indietro));
      const dici = (stato, testo) => { esito.dataset.stato = stato; esito.textContent = testo; mostraAzioni(); };
      const finito = () => { avanti.textContent = 'Continua'; avanti.classList.add('pronto'); };
      return { carta, corpo, dici, finito, esito };
    }

    const TIPI = {
      // Una risposta giusta: si può riprovare.
      scelta(sosta) {
        const s = scheda(sosta);
        sosta.opzioni.forEach((o, i) => s.corpo.append(bottone(o.testo, evento => {
          const giusta = i === sosta.giusta;
          evento.currentTarget.dataset.stato = giusta ? 'corretto' : 'riprova';
          s.dici(giusta ? 'corretto' : 'riprova', (giusta ? 'Corretto. ' : 'Non ancora. ') + o.riscontro);
          if (giusta) { s.corpo.querySelectorAll('button').forEach(b => { b.disabled = true; }); s.finito(); }
        })));
        return s.carta;
      },
      // Nessuna risposta giusta: si prende posizione.
      opinione(sosta) {
        const s = scheda(sosta);
        const bottoni = sosta.opzioni.map(o => bottone(o.testo, evento => {
          bottoni.forEach(b => b.setAttribute('aria-pressed', String(b === evento.currentTarget)));
          s.dici('nota', o.riscontro);
          s.finito();
        }));
        s.corpo.append(...bottoni);
        return s.carta;
      },
      // Toccare le parole dentro una frase.
      parole(sosta) {
        const s = scheda(sosta);
        s.corpo.classList.add('vi-frase');
        sosta.parti.forEach(p => s.corpo.append(bottone(p.testo, evento => {
          evento.currentTarget.dataset.stato = p.giusta ? 'corretto' : 'riprova';
          s.dici(p.giusta ? 'corretto' : 'riprova', (p.giusta ? 'Corretto. ' : 'Non è questa. ') + p.riscontro);
          if (p.giusta) { s.corpo.querySelectorAll('button').forEach(b => { b.disabled = true; }); s.finito(); }
        }, 'vi-parola')));
        return s.carta;
      },
      // La stessa domanda torna a ogni nuovo documento: l’alunno conferma o cambia la sua ipotesi.
      ipotesi(sosta) {
        const s = scheda(sosta);
        const qui = soste.indexOf(sosta);
        const prima = soste.slice(0, qui).map(x => ipotesiScelte.get(x)).filter(x => x !== undefined).pop();
        const bottoni = dati.ipotesi.map((testo, i) => {
          const voce = bottone(testo, () => {
            ipotesiScelte.set(sosta, i);
            bottoni.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
            s.dici('nota', (prima === undefined ? '' : prima === i ? 'Confermi la tua ipotesi. ' : 'Hai cambiato ipotesi. ') + sosta.riscontri[i]);
            s.finito();
          });
          if (i === prima) voce.append(el('span', { class: 'vi-vista', testo: 'la tua ipotesi di prima' }));
          return voce;
        });
        s.corpo.append(...bottoni);
        return s.carta;
      },
      // Alla fine: come è cambiata l’ipotesi, documento dopo documento.
      percorso(sosta) {
        const s = scheda(sosta);
        const scelte = soste.filter(x => x.tipo === 'ipotesi').map(x => [x.dopo, ipotesiScelte.get(x)]);
        s.corpo.append(el('ol', { class: 'vi-percorso' }, ...scelte.map(([nome, i]) =>
          el('li', {}, el('span', { testo: nome }), el('strong', { testo: i === undefined ? 'Nessuna scelta' : dati.ipotesi[i] })))));
        const date = scelte.map(x => x[1]).filter(i => i !== undefined);
        s.dici('nota', (!date.length ? '' : new Set(date).size > 1 ? sosta.cambiata + ' ' : date.length > 1 ? sosta.uguale + ' ' : '') + sosta.nota);
        s.finito();
        return s.carta;
      },
      // Un elemento alla volta, da mettere nel gruppo giusto.
      smista(sosta) {
        const s = scheda(sosta);
        let i = 0;
        let bene = 0;
        function mostra() {
          const v = sosta.voci[i];
          delete s.esito.dataset.stato;
          s.esito.textContent = '';
          const gruppi = sosta.gruppi.map((g, k) => bottone(g, evento => {
            const giusto = k === v.gruppo;
            if (giusto) bene++;
            gruppi.forEach((b, j) => { b.disabled = true; if (j === v.gruppo) b.dataset.stato = 'corretto'; });
            if (!giusto) evento.currentTarget.dataset.stato = 'riprova';
            i++;
            const ultimo = i === sosta.voci.length;
            s.dici(giusto ? 'corretto' : 'riprova', (giusto ? 'Corretto. ' : 'Era «' + sosta.gruppi[v.gruppo] + '». ') + v.riscontro
              + (ultimo ? ' Hai risposto bene a ' + bene + ' su ' + sosta.voci.length + '.' : ''));
            if (ultimo) s.finito();
            else { const poi = bottone('Prossima', mostra, 'vi-prossima'); s.corpo.append(poi); poi.focus({ preventScroll: true }); }
          }));
          s.corpo.replaceChildren(el('p', { class: 'vi-passo', testo: (i + 1) + ' di ' + sosta.voci.length }),
            el('p', { class: 'vi-voce', testo: v.testo }), el('div', { class: 'vi-gruppi' }, ...gruppi));
        }
        mostra();
        return s.carta;
      },
      // Prima si stima, poi il video dà il numero.
      stima(sosta) {
        const s = scheda(sosta);
        const cursore = el('input', { type: 'range', min: '0', max: '100', step: '1', value: '50', class: 'vi-cursore', 'aria-label': sosta.domanda });
        const numero = el('output', { class: 'vi-numero', testo: '50 su 100' });
        cursore.addEventListener('input', () => { numero.textContent = cursore.value + ' su 100'; });
        const conferma = bottone('Conferma la stima', () => {
          memoria.stima = Number(cursore.value);
          cursore.disabled = true;
          conferma.disabled = true;
          s.dici('nota', sosta.dopo);
          s.finito();
        }, 'vi-prossima');
        s.corpo.append(numero, cursore, conferma);
        return s.carta;
      },
      confronto(sosta) {
        const s = scheda(sosta);
        const riga = (nome, valore, testo, classe) => el('div', { class: 'vi-riga ' + classe }, el('span', { testo: nome }),
          el('span', { class: 'vi-barretta', style: '--v:' + valore + '%' }), el('strong', { testo }));
        if (memoria.stima !== undefined) s.corpo.append(riga('La tua stima', memoria.stima, memoria.stima + ' su 100', 'tua'));
        sosta.dati.forEach(d => s.corpo.append(riga(d.nome, d.valore, d.testo, 'dato')));
        s.dici('nota', memoria.stima === undefined ? sosta.nota
          : (memoria.stima > sosta.dati[0].valore + 10 ? 'La tua stima era più alta. ' : memoria.stima < sosta.dati[0].valore - 10 ? 'La tua stima era più bassa. ' : 'La tua stima era vicina al dato. ') + sosta.nota);
        s.finito();
        return s.carta;
      },
      // L’esercizio della pagina entra nel video: è lo stesso, con lo stesso salvataggio.
      campo(sosta) {
        const esercizio = document.getElementById(sosta.campo);
        const segno = el('div', { class: 'vi-segnaposto', testo: 'La domanda è aperta nel video.' });
        esercizio.before(segno);
        // Nel video basta toccare la risposta: il controllo parte da solo.
        const controlla = () => { esercizio.querySelector('[data-controlla]').click(); mostraAzioni(); };
        esercizio.addEventListener('change', controlla);
        inSosta.rimetti = () => { esercizio.removeEventListener('change', controlla); segno.replaceWith(esercizio); };
        return el('div', { class: 'vi-carta' }, esercizio, el('div', { class: 'vi-azioni' },
          bottone('Continua', continua, 'vi-avanti pronto'), bottone('Rivedi', () => rivedi(sosta.da), 'vi-indietro')));
      },
    };

    function ferma(sosta, indice) {
      video.pause();
      inSosta = { indice };
      apri(TIPI[sosta.tipo](sosta));
    }

    video.addEventListener('timeupdate', () => {
      const ora = video.currentTime;
      // Si ferma solo se il video arriva alla sosta scorrendo, non se si salta più avanti.
      if (!inSosta && attive() && !video.seeking && ora > precedente && ora - precedente < 2) {
        const i = soste.findIndex((s, k) => !fatte.has(k) && precedente < s.t && ora >= s.t);
        if (i >= 0) ferma(soste[i], i);
      }
      precedente = ora;
    });

    // ---- Bivio: la scelta cambia il seguito del video.
    if (dati.bivio) {
      const b = dati.bivio;
      const attivita = document.getElementById(b.campo + '-es');
      const inizio = { src: video.querySelector('source').getAttribute('src'), vtt: video.querySelector('track').getAttribute('src'), poster: video.getAttribute('poster') };
      const viste = new Set();
      let ramo = null;
      const carica = (src, vtt, poster) => {
        video.querySelector('track').setAttribute('src', vtt);
        video.poster = poster;
        video.src = src;
        precedente = 0;
      };
      const scegli = () => {
        ramo = null;
        inSosta = { indice: 'bivio' };
        apri(el('div', { class: 'vi-carta' }, el('p', { class: 'vi-domanda', testo: b.domanda }),
          el('div', { class: 'vi-corpo' }, ...b.rami.map((r, i) => {
            const voce = bottone(r.testo, () => {
              ramo = i;
              viste.add(i);
              // Segna la scelta nell’attività della pagina, che la salva.
              const nella = attivita.querySelector('[data-domanda="d' + i + '"]');
              if (nella && !nella.disabled && nella.getAttribute('aria-expanded') !== 'true') nella.click();
              chiudiSopra();
              carica(r.src, r.vtt, r.poster);
              video.play().catch(() => {});
            });
            if (viste.has(i)) voce.append(el('span', { class: 'vi-vista', testo: 'già provata' }));
            return voce;
          })),
          el('div', { class: 'vi-azioni' }, bottone('Riascolta Rosaria', () => { chiudiSopra(); carica(inizio.src, inizio.vtt, inizio.poster); video.play().catch(() => {}); }, 'vi-indietro'))));
      };
      video.addEventListener('ended', () => {
        if (ramo === null) return scegli();
        const r = b.rami[ramo];
        inSosta = { indice: 'esito' };
        const tutte = viste.size === b.rami.length;
        apri(el('div', { class: 'vi-carta' }, el('p', { class: 'vi-domanda', testo: 'Che cosa è successo' }),
          el('p', { class: 'vi-esito', 'data-stato': 'nota', testo: r.esito }),
          el('div', { class: 'vi-azioni' }, bottone(tutte ? 'Torna alle risposte' : 'Prova un’altra risposta', scegli, 'vi-avanti pronto'),
            bottone('Scrivi la tua risposta', () => {
              schermoIntero(false);
              chiudiSopra();
              carica(inizio.src, inizio.vtt, inizio.poster);
              ramo = null;
              const dopo = document.getElementById(b.poi);
              dopo.scrollIntoView({ behavior: dolce(), block: 'start' });
              dopo.querySelector('textarea')?.focus({ preventScroll: true });
            }, 'vi-indietro'))));
      });
    }

    figura.addEventListener('mo:vai', evento => { if (inSosta) chiudiSopra(); vai(evento.detail); });
    aggiorna();
  }
  document.querySelectorAll('.video-uda video').forEach(prepara);

  // «Rivedi»: dal quiz finale al punto giusto del video.
  document.querySelectorAll('a[data-vai]').forEach(link => link.addEventListener('click', event => {
    const video = document.querySelector('#v-' + link.dataset.vai + ' video');
    if (!video) return;
    event.preventDefault();
    const secondi = Number(link.dataset.secondi) || 0;
    const parti = () => {
      const figura = video.closest('.video-uda');
      if (figura.querySelector('.vi')) figura.dispatchEvent(new CustomEvent('mo:vai', { detail: secondi }));
      else { video.currentTime = secondi; video.play().catch(() => {}); }
    };
    video.scrollIntoView({ behavior: dolce(), block: 'center' });
    if (video.readyState >= 1) parti();
    else { video.addEventListener('loadedmetadata', parti, { once: true }); video.preload = 'metadata'; video.load(); }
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
