// Video animati in codice (UDA 13 di quinta, «La sala d’ascolto»). La scena è fatta di elementi della pagina, non di un filmato:
// la voce segna il tempo, gli elementi con data-q compaiono al momento giusto e le scelte dell’alunno cambiano la scena.
// Tutto sta nel blocco JSON della figura: «passi» (audio, sottotitoli, comparse) e «soste» (domande).
// Le scelte non si salvano, salvo dove la sosta indica un «campo» della pagina.
(() => {
  const vistaDocente = new URLSearchParams(location.search).has('docente');
  const figure = Array.from(document.querySelectorAll('[data-video-codice]'));
  const fermi = [];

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

  function prepara(figura) {
    const dati = JSON.parse(figura.querySelector('script[data-vc]').textContent);
    const cornice = figura.querySelector('.vc-cornice');
    const scena = figura.querySelector('.vc-scena');
    const zona = figura.querySelector('.vc-zona');
    const pezzi = Array.from(scena.querySelectorAll('[data-q]'));
    const onde = Array.from(scena.querySelectorAll('.vc-onda'));
    onde.forEach(o => { for (let i = 0; i < 24; i++) o.append(el('i')); });

    const audio = el('audio', { preload: 'none' });
    const sottotitolo = el('p', { class: 'vc-sottotitolo' });
    const pannello = el('div', { class: 'vc-pannello', role: 'group', 'aria-label': 'Domanda nel video', tabindex: '-1', hidden: true });
    zona.replaceChildren(sottotitolo, pannello);
    const avvio = el('button', { type: 'button', class: 'vc-avvio', clic: () => parti() }, el('span', { 'aria-hidden': 'true', testo: '▶' }), dati.avvio || 'Avvia il video');
    cornice.append(audio, avvio);

    const pausa = el('button', { type: 'button', testo: 'Pausa', clic: () => (inCorso ? ferma() : riprendi()) });
    const indietro = el('button', { type: 'button', testo: 'Riascolta', clic: () => riascolta() });
    const daCapo = el('button', { type: 'button', testo: 'Ricomincia', clic: () => { azzera(); parti(); } });
    const intero = el('button', { type: 'button', testo: 'Schermo intero', clic: () => schermo(!grande()) });
    const barra = el('div', { class: 'vc-barra' }, pausa, indietro, daCapo, intero);
    const filo = el('div', { class: 'vc-filo', 'aria-hidden': 'true' }, el('b'));
    zona.before(filo);
    cornice.append(barra);

    let passo = null;        // passo in riproduzione
    let ultimo = null;       // ultimo passo sentito, per «Riascolta»
    let base = new Set();    // che cosa era in scena all’inizio del passo
    let baseMenu = null;     // la scena a cui torna un menu di scelte
    let inCorso = false;
    let sosta = null;
    let muto = false;        // se l’audio non si carica, il tempo scorre lo stesso
    let orologio = 0;
    let daQuando = 0;
    let viste = new Set();
    let collocati = {};

    const ora = () => (muto ? orologio + (inCorso ? (performance.now() - daQuando) / 1000 : 0) : audio.currentTime);
    const grande = () => document.fullscreenElement === cornice || cornice.classList.contains('pieno');

    function inScena(p, t) {
      const s = new Set(base);
      (p.mostra || []).forEach(([quando, chiave]) => { if (t >= quando) s.add(chiave); });
      (p.togli || []).forEach(([quando, chiave]) => { if (t >= quando) s.delete(chiave); });
      return s;
    }
    let firma = '';
    function disegna(s) {
      const nuova = Array.from(s).sort().join(' ');
      if (nuova === firma) return;
      firma = nuova;
      pezzi.forEach(n => n.classList.toggle('on', n.dataset.q.split(' ').some(k => s.has(k))));
      scena.querySelectorAll('[data-via]').forEach(n => n.classList.toggle('via', n.dataset.via.split(' ').some(k => s.has(k))));
      scena.querySelectorAll('[data-acceso]').forEach(n => n.classList.toggle('acceso', s.has(n.dataset.acceso)));
      fili(s);
    }
    // Fili tesi fra due elementi della scena: si misurano ogni volta, così seguono anche il telefono.
    const tela = scena.querySelector('svg.vc-fili');
    function fili(s) {
      if (!tela) return;
      const r = scena.getBoundingClientRect();
      tela.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
      tela.replaceChildren(...(dati.fili || []).filter(f => s.has(f.quando)).map(f => {
        const a = scena.querySelector('[data-nodo="' + f.da + '"]').getBoundingClientRect();
        const b = scena.querySelector('[data-nodo="' + f.a + '"]').getBoundingClientRect();
        const x1 = a.right - r.left - 6, y1 = (a.top + a.bottom) / 2 - r.top;
        const x2 = b.right - r.left - 14, y2 = b.top - r.top;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        const fuori = Math.min(r.width - 3, Math.max(x1, x2) + 16);
        p.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + fuori + ' ' + y1 + ' ' + fuori + ' ' + (y2 - 10) + ' ' + x2 + ' ' + y2);
        return p;
      }));
    }

    function voce(p, t) {
      const c = (p.righe || []).filter(x => t >= x[0] - .05).pop();
      if (c && sottotitolo.dataset.n !== String(c[0])) {
        sottotitolo.dataset.n = c[0];
        sottotitolo.dataset.chi = c[3];
        sottotitolo.replaceChildren(c[2] ? el('strong', { testo: c[2] + ' ' }) : '', c[1]);
      }
      const h = Number((p.onda || '')[Math.floor(t * 12)] || 0);
      onde.forEach(o => {
        const parla = inCorso && c && o.dataset.chi === c[3];
        o.classList.toggle('parla', Boolean(parla));
        if (parla) Array.from(o.children).forEach((b, i) => {
          const v = Number((p.onda || '')[Math.floor(t * 12) - Math.abs(i - 12)] || 0);
          b.style.setProperty('--h', Math.max(.08, (Math.abs(i - 12) < 2 ? h : v) / 9 * (1 - Math.abs(i - 12) / 15)));
        });
      });
    }

    let giro = 0;
    function batti() {
      if (!inCorso || !passo) return;
      const p = dati.passi[passo];
      const t = ora();
      disegna(inScena(p, t));
      voce(p, t);
      filo.firstChild.style.width = Math.min(100, t / p.durata * 100) + '%';
      if (muto && t >= p.durata) return finePasso();
      giro = requestAnimationFrame(batti);
    }

    let vai = function (nome) {
      passo = nome;
      ultimo = nome;
      const p = dati.passi[nome];
      chiudiSosta();
      sottotitolo.dataset.n = '';
      sottotitolo.replaceChildren();
      orologio = 0;
      if (!muto) audio.src = dati.audio + nome + '.mp3';
      riprendi();
    };
    function riprendi() {
      if (!passo) return parti();
      altri();
      inCorso = true;
      daQuando = performance.now();
      avvio.hidden = true;
      cornice.classList.add('avviato');
      barra.hidden = false;
      pausa.textContent = 'Pausa';
      if (!muto) audio.play().catch(errore => {
        if (errore.name === 'AbortError') return;
        if (errore.name === 'NotAllowedError') { ferma(); return; }
        senzaAudio();
      });
      cancelAnimationFrame(giro);
      giro = requestAnimationFrame(batti);
    }
    function ferma() {
      if (muto && inCorso) orologio = ora();
      inCorso = false;
      audio.pause();
      pausa.textContent = 'Continua';
      onde.forEach(o => o.classList.remove('parla'));
    }
    function senzaAudio() {
      if (muto) return;
      orologio = audio.currentTime || 0;
      muto = true;
      daQuando = performance.now();
      figura.querySelector('.vc-avviso')?.removeAttribute('hidden');
    }
    audio.addEventListener('error', () => { if (audio.src) { senzaAudio(); if (inCorso) { cancelAnimationFrame(giro); giro = requestAnimationFrame(batti); } } });
    audio.addEventListener('ended', finePasso);

    function finePasso() {
      if (!passo) return;
      const p = dati.passi[passo];
      const arrivo = inScena(p, 1e9);
      inCorso = false;
      onde.forEach(o => o.classList.remove('parla'));
      cancelAnimationFrame(giro);
      filo.firstChild.style.width = '100%';
      base = arrivo;
      disegna(base);
      passo = null;
      segui(p.poi);
    }
    function segui(nome) {
      if (!nome) return finale();
      if (dati.passi[nome]) return vai(nome);
      apri(nome);
    }
    function finale() {
      sosta = null;
      pausa.disabled = true;
      sottotitolo.hidden = true;
      pannello.hidden = false;
      pannello.replaceChildren(el('p', { class: 'vc-domanda', testo: dati.fine }));
    }

    function parti() {
      if (!muto) Object.keys(dati.passi).reduce((prima, n) => prima.then(() => fetch(dati.audio + n + '.mp3').catch(() => {})), Promise.resolve());
      base = new Set(dati.scena || []);
      firma = '';
      disegna(base);
      vai(dati.inizio);
    }
    function azzera() {
      ferma();
      baseMenu = null;
      viste = new Set();
      collocati = {};
      scena.querySelectorAll('[data-segno]').forEach(n => { n.style.removeProperty('--x'); delete n.dataset.zona; });
    }
    let prima = null; // scena all’inizio dell’ultimo passo
    const vaiSemplice = vai;
    vai = function (nome) { prima = new Set(base); pausa.disabled = false; vaiSemplice(nome); };
    function riascolta() {
      if (!ultimo) return;
      ferma();
      base = new Set(prima);
      firma = '';
      vaiSemplice(ultimo);
      pausa.disabled = false;
    }

    // ---- Soste
    function chiudiSosta() {
      sosta = null;
      cornice.classList.remove('in-sosta');
      scena.classList.remove('si-tocca');
      scena.querySelectorAll('[data-tocca]').forEach(n => { n.disabled = true; });
      pannello.hidden = true;
      pannello.replaceChildren();
      sottotitolo.hidden = false;
    }
    function apri(nome) {
      sosta = dati.soste[nome];
      cornice.classList.add('in-sosta');
      pausa.disabled = true;
      sottotitolo.hidden = true;
      pannello.hidden = false;
      TIPI[sosta.tipo](sosta);
      pannello.focus({ preventScroll: true });
      if (!grande()) {
        const r = cornice.getBoundingClientRect();
        const giu = r.bottom > innerHeight - 76;
        if (giu || r.top < 0) scrollBy({ top: Math.min(r.top - 8, Math.max(r.bottom - innerHeight + 76, r.top < 0 ? r.top - 8 : 0)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      } else pannello.scrollIntoView({ block: 'nearest' });
    }
    function scheda(s) {
      const corpo = el('div', { class: 'vc-scelte' });
      const esito = el('p', { class: 'vc-esito', role: 'status' });
      const avanti = el('button', { type: 'button', class: 'vc-avanti', testo: 'Salta', clic: () => segui(s.poi) });
      pannello.replaceChildren(el('p', { class: 'vc-domanda', testo: s.domanda }), corpo, esito, el('div', { class: 'vc-azioni' }, avanti));
      return {
        corpo, avanti,
        dici(stato, testo) { esito.dataset.stato = stato; esito.textContent = testo; },
        pronto() { avanti.textContent = 'Continua'; avanti.classList.add('pronto'); avanti.scrollIntoView({ block: 'nearest' }); },
      };
    }
    const TIPI = {
      // Menu: ogni voce fa partire un pezzo; poi si torna qui e si può provarne un’altra.
      menu(s) {
        const nome = Object.keys(dati.soste).find(k => dati.soste[k] === s);
        if (!baseMenu) baseMenu = new Set(base);
        else { (s.tieni || []).forEach(k => { if (base.has(k)) baseMenu.add(k); }); base = new Set(baseMenu); disegna(base); }
        const n = s.voci.filter(v => viste.has(v.passo)).length;
        pannello.replaceChildren(el('p', { class: 'vc-domanda', testo: n ? s.ancora : s.domanda }),
          el('div', { class: 'vc-scelte' }, ...s.voci.map(v => el('button', { type: 'button', class: 'vc-scelta', clic: () => { viste.add(v.passo); vai(v.passo); } },
            v.testo, v.nota ? el('span', { testo: v.nota }) : null, viste.has(v.passo) ? el('em', { testo: 'già ascoltata' }) : null))),
          el('div', { class: 'vc-azioni' }, n >= (s.minimo || 1) ? el('button', { type: 'button', class: 'vc-avanti pronto', testo: s.avanti || 'Vai avanti', clic: () => segui(s.poi) }) : null));
        return nome;
      },
      scelta(s) {
        const p = scheda(s);
        s.opzioni.forEach((o, i) => p.corpo.append(el('button', { type: 'button', class: 'vc-scelta', testo: o.testo, clic: evento => {
          const giusta = i === s.giusta;
          evento.currentTarget.dataset.stato = giusta ? 'corretto' : 'riprova';
          p.dici(giusta ? 'corretto' : 'riprova', (giusta ? 'Corretto. ' : 'Non ancora. ') + o.riscontro);
          if (!giusta) return;
          p.corpo.querySelectorAll('button').forEach(b => { b.disabled = true; });
          (s.mostra || []).forEach(k => base.add(k));
          disegna(base);
          p.pronto();
        } })));
        p.avanti.addEventListener('click', () => (s.mostra || []).forEach(k => base.add(k)), true);
      },
      // Si toccano le frasi direttamente nella scena.
      tocca(s) {
        const p = scheda(s);
        const trovate = new Set();
        scena.classList.add('si-tocca');
        scena.querySelectorAll('[data-tocca]').forEach(n => {
          n.disabled = false;
          n.onclick = () => {
            if (sosta !== s) return;
            const r = s.riscontri[n.dataset.tocca];
            const giusta = s.giusti.includes(n.dataset.tocca);
            if (!giusta) { p.dici('riprova', 'Non è questa. ' + r); return; }
            trovate.add(n.dataset.tocca);
            base.add(s.mostra[n.dataset.tocca]);
            disegna(base);
            const mancano = s.giusti.length - trovate.size;
            p.dici('corretto', 'Corretto. ' + r + (mancano ? ' Ne manca ' + (mancano === 1 ? 'una.' : 'più di una.') : ''));
            if (!mancano) { scena.classList.remove('si-tocca'); p.pronto(); }
          };
        });
        p.avanti.addEventListener('click', () => s.giusti.forEach(k => base.add(s.mostra[k])), true);
      },
      // Nessuna posizione è sbagliata: si mette il caso sulla linea e l’idea cambia.
      colloca(s) {
        const p = scheda(s);
        const bottoni = s.zone.map((z, i) => el('button', { type: 'button', class: 'vc-scelta', 'aria-pressed': 'false', testo: z, clic: () => {
          bottoni.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
          const segno = scena.querySelector('[data-segno="' + s.segno + '"]');
          segno.style.setProperty('--x', i);
          segno.dataset.zona = i;
          collocati[s.nome] = z;
          Array.from(base).filter(k => k.startsWith('i-')).forEach(k => base.delete(k));
          base.add(s.mostra);
          baseMenu?.add('segno-' + s.segno);
          base.add('segno-' + s.segno);
          disegna(base);
          p.dici('nota', s.riscontri[i]);
          p.pronto();
          scrivi(s, z);
        } }));
        p.corpo.classList.add('in-fila');
        p.corpo.append(...bottoni);
      },
    };
    // La scelta arriva nel campo della pagina, che la salva con le altre risposte.
    function scrivi(s, zona) {
      const campo = s.campo && document.getElementById(s.campo);
      if (!campo || vistaDocente || campo.readOnly || campo.disabled) return;
      const righe = campo.value.split('\n').filter(r => r.trim() && !r.startsWith(s.nome + ':'));
      righe.push(s.nome + ': ' + zona[0].toLowerCase() + zona.slice(1));
      campo.value = righe.join('\n');
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      campo.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function schermo(si) {
      if (si && cornice.requestFullscreen) cornice.requestFullscreen().catch(() => pieno(true));
      else if (si) pieno(true);
      else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); pieno(false); }
      nomeIntero();
    }
    function pieno(si) { cornice.classList.toggle('pieno', si); document.documentElement.classList.toggle('vc-fermo', si); nomeIntero(); }
    function nomeIntero() { intero.textContent = grande() ? 'Riduci' : 'Schermo intero'; requestAnimationFrame(() => fili(new Set(base))); }
    document.addEventListener('fullscreenchange', nomeIntero);
    cornice.addEventListener('keydown', e => { if (e.key === 'Escape' && cornice.classList.contains('pieno')) schermo(false); });
    addEventListener('resize', () => { if (firma) fili(passo ? inScena(dati.passi[passo], ora()) : base); });

    function altri() { fermi.forEach(f => { if (f !== fermaSeVa) f(); }); document.querySelectorAll('video, .audio-uda audio').forEach(m => m.pause()); }
    const fermaSeVa = () => { if (inCorso) ferma(); };
    fermi.push(fermaSeVa);

    barra.hidden = true;
    disegna(new Set(dati.copertina || dati.scena || []));
    figura.classList.add('pronta');
  }
  figure.forEach(prepara);

  // Il campo con le scelte fatte nel video si riempie dal video, non a mano.
  document.querySelectorAll('[data-da-video]').forEach(campo => campo.addEventListener('beforeinput', e => e.preventDefault()));
})();
