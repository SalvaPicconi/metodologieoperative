// «La mappa del paese» (quinta, UDA 12): si organizza un'attività e la mappa mostra chi può venire e chi resta fuori.
// Le prove restano scritte in frasi in un campo della pagina, che si salva come ogni altra risposta.
(() => {
  const PERSONE = {
    peppina: { nome: 'Peppina', eta: 88, x: 62, y: 318 },
    pietro: { nome: 'Pietro', eta: 81, x: 318, y: 74 },
    mariangela: { nome: 'Mariangela', eta: 74, x: 288, y: 484 },
    gavino: { nome: 'Gavino', eta: 70, x: 436, y: 462 },
    nadia: { nome: 'Nadia', eta: 67, x: 48, y: 484 },
  };
  const VOCI = {
    dove: { nome: 'Dove', salone: 'Salone del centro', biblioteca: 'Biblioteca', officina: 'Officina della scuola' },
    quando: { nome: 'Quando', martedi: 'Martedì, dalle 10 alle 12', giovedi: 'Giovedì, dalle 15 alle 17.30', venerdi: 'Venerdì, dalle 20.30' },
    invito: { nome: 'Invito', manifesto: 'Manifesto «Per anziani soli»', online: 'Messaggio nel gruppo online del paese', voce: 'Invito a voce, da una persona conosciuta' },
    attivita: { nome: 'Attività', tombola: 'Tombola con musica', riparare: 'Riparare oggetti con gli studenti', raccontare: 'Raccontare e registrare mestieri e ricette' },
    risorsa: { nome: 'Una risorsa in più', nessuna: 'Nessuna', auto: 'Un passaggio in auto dalla frazione', operatore: 'Un operatore a casa di chi assiste', stanza: 'Una stanza a parte, per un gruppo piccolo' },
  };
  // Combinazioni che il paese non permette.
  function impossibile(s) {
    if (s.dove === 'officina' && s.quando !== 'giovedi') return 'L’officina della scuola è libera soltanto il giovedì pomeriggio.';
    if (s.dove === 'biblioteca' && s.quando === 'venerdi') return 'La biblioteca la sera è chiusa.';
    if (s.attivita === 'riparare' && s.dove !== 'officina') return 'Per riparare servono i banchi e gli attrezzi dell’officina.';
    if (s.attivita === 'tombola' && s.dove === 'biblioteca') return 'In biblioteca la musica non si può mettere.';
    return '';
  }
  // Per ogni persona il primo ostacolo che la ferma; stringa vuota se può venire.
  const OSTACOLO = {
    peppina(s) {
      if (s.invito === 'online') return 'non usa il telefono per i messaggi';
      if (s.invito === 'manifesto') return 'sul manifesto ha letto «anziani soli» e si vergogna';
      if (s.quando === 'venerdi') return 'la sera non esce';
      if (s.dove === 'salone') return 'il salone è al primo piano e non c’è l’ascensore';
      if (s.attivita === 'tombola') return 'con la musica non capisce che cosa le dicono';
      if (s.dove === 'officina' && s.risorsa !== 'stanza') return 'il rumore dell’officina le impedisce di seguire';
      return '';
    },
    pietro(s) {
      if (s.invito === 'online') return 'nella frazione il telefono prende male e i messaggi non li legge';
      if (s.invito === 'manifesto') return 'il manifesto nella frazione non è arrivato';
      if (s.quando === 'venerdi') return 'la sera non esce';
      if (s.attivita === 'tombola') return 'la tombola non gli interessa';
      if (s.quando === 'giovedi' && s.risorsa !== 'auto') return 'l’ultima corriera parte alle 17, prima della fine';
      return '';
    },
    mariangela(s) {
      if (s.invito === 'online') return 'nel gruppo online non c’è';
      if (s.invito === 'manifesto') return 'non è sola: vive con il marito e pensa che l’invito non la riguardi';
      if (s.quando !== 'martedi' && s.risorsa !== 'operatore') return 'non può lasciare il marito da solo';
      return '';
    },
    gavino(s) {
      if (s.invito === 'manifesto') return 'non si sente un anziano solo';
      if (s.quando === 'martedi') return 'la mattina è in campagna';
      if (s.attivita !== 'riparare') return 'viene soltanto se c’è qualcosa da fare con le mani';
      return '';
    },
    nadia(s) {
      if (s.invito === 'online') return 'nel gruppo online del paese nessuno l’ha inserita';
      if (s.invito === 'manifesto') return 'pensa che l’iniziativa sia per la gente del posto';
      if (s.quando === 'martedi') return 'la mattina lavora';
      return '';
    },
  };

  const NS = 'http://www.w3.org/2000/svg';
  const svg = (nome, attr, testo) => {
    const n = document.createElementNS(NS, nome);
    Object.entries(attr).forEach(([k, v]) => n.setAttribute(k, v));
    if (testo) n.textContent = testo;
    return n;
  };
  const el = (nome, classe, testo) => {
    const n = document.createElement(nome);
    if (classe) n.className = classe;
    if (testo) n.textContent = testo;
    return n;
  };

  function disegna(persone) {
    const s = svg('svg', { viewBox: '0 0 480 530', role: 'img', class: 'mappa-disegno',
      'aria-label': 'Mappa di Perdalta, paese inventato. In alto la frazione Sa Costa, a sei chilometri; in basso il paese con centro, biblioteca, officina della scuola, municipio, farmacia e bar.' });
    s.append(svg('rect', { width: 480, height: 530, fill: '#eaf3e4' }));
    s.append(svg('path', { d: 'M0 150 Q90 60 190 130 T400 150 T480 120 V0 H0Z', fill: '#d3e4c8' }));
    s.append(svg('path', { d: 'M0 90 Q70 20 160 80 T300 40 T480 70 V0 H0Z', fill: '#bdd5af' }));
    s.append(svg('path', { d: 'M372 108 C300 150 440 190 350 222 S230 230 232 300 V520', fill: 'none', stroke: '#fff', 'stroke-width': 20, 'stroke-linecap': 'round' }));
    s.append(svg('path', { d: 'M20 392 H460', fill: 'none', stroke: '#fff', 'stroke-width': 18, 'stroke-linecap': 'round' }));
    s.append(svg('path', { d: 'M372 108 C300 150 440 190 350 222 S230 230 232 300', fill: 'none', stroke: '#8a94a3', 'stroke-width': 2, 'stroke-dasharray': '8 8' }));
    s.append(svg('text', { x: 402, y: 192, class: 'mappa-nota' }, '6 km'));
    const casa = (x, y, w, h, colore, nome, sotto) => {
      s.append(svg('path', { d: `M${x - 5} ${y} L${x + w / 2} ${y - 20} L${x + w + 5} ${y}Z`, fill: '#a8492f' }));
      s.append(svg('rect', { x, y, width: w, height: h, fill: colore, stroke: '#17385a', 'stroke-width': 1.5 }));
      s.append(svg('rect', { x: x + w / 2 - 6, y: y + h - 18, width: 12, height: 18, fill: '#17385a' }));
      s.append(svg('text', { x: x + w / 2, y: y + h + 17, class: 'mappa-luogo' }, nome));
      if (sotto) s.append(svg('text', { x: x + w / 2, y: y + h + 33, class: 'mappa-luogo' }, sotto));
    };
    casa(376, 62, 34, 26, '#fff', 'Sa Costa');
    casa(424, 70, 28, 22, '#fff', '');
    casa(28, 222, 62, 40, '#f7f1e3', 'Municipio');
    casa(126, 222, 66, 40, '#f7f1e3', 'Biblioteca');
    casa(270, 268, 74, 50, '#fdebf2', 'Centro', '(primo piano)');
    casa(378, 288, 80, 44, '#e7f5f2', 'Officina', 'della scuola');
    casa(110, 330, 50, 34, '#fff', '');
    casa(128, 428, 56, 34, '#fff', 'Farmacia');
    casa(268, 424, 46, 28, '#fff', '');
    casa(362, 428, 46, 34, '#fff', 'Bar');
    casa(20, 424, 46, 28, '#fff', '');
    s.append(svg('circle', { cx: 232, cy: 392, r: 22, fill: '#f7f1e3', stroke: '#c9b98f', 'stroke-width': 2 }));
    s.append(svg('text', { x: 232, y: 366, class: 'mappa-luogo' }, 'Piazza'));
    const spilli = {};
    persone.forEach(id => {
      const p = PERSONE[id];
      const g = svg('g', { class: 'mappa-spillo' });
      g.append(svg('circle', { cx: p.x, cy: p.y, r: 17 }), svg('text', { x: p.x, y: p.y + 7, class: 'mappa-segno' }, p.nome[0]),
        svg('text', { x: p.x, y: p.y + 35, class: 'mappa-nome' }, p.nome));
      s.append(g);
      spilli[id] = g;
    });
    return { s, spilli };
  }

  document.querySelectorAll('[data-mappa]').forEach(blocco => {
    const persone = blocco.dataset.persone.split(' ').filter(Boolean);
    const { s, spilli } = disegna(persone);
    blocco.querySelector('[data-disegno]').append(s);
    if (blocco.dataset.mappa === 'guarda') return;

    const campo = document.getElementById(blocco.dataset.campo);
    const comandi = blocco.querySelector('[data-comandi]');
    const esito = blocco.querySelector('[data-esito-mappa]');
    const massimo = Number(blocco.dataset.prove);
    const scelte = JSON.parse(blocco.dataset.scelte);
    const abbinata = { salone: 'tombola', officina: 'riparare', biblioteca: 'raccontare' };
    const stato = {};
    const gruppo = blocco.dataset.campo + '_';

    Object.entries(scelte).forEach(([voce, opzioni]) => {
      const f = el('fieldset', 'mappa-scelta');
      f.append(el('legend', null, VOCI[voce].nome));
      opzioni.forEach(o => {
        const l = el('label');
        const i = el('input');
        i.type = 'radio';
        // Senza «name» nel salvataggio: ciò che conta è la prova registrata nel campo.
        i.setAttribute('data-no-save', '');
        i.name = '_' + gruppo + voce;
        i.value = o;
        i.addEventListener('change', () => { stato[voce] = o; });
        l.append(i, el('span', null, VOCI[voce][o]));
        f.append(l);
      });
      comandi.append(f);
    });
    const prova = el('button', 'controlla-verifica mappa-prova', 'Guarda chi può venire');
    const togli = el('button', 'azione-secondaria', 'Cancella l’ultima prova');
    prova.type = togli.type = 'button';
    const azioni = el('div', 'azioni-verifica');
    azioni.append(prova, togli);
    comandi.append(azioni);

    const righe = () => campo.value.split('\n\n').filter(r => r.trim());
    // Risposta già corretta, vista del docente: la mappa si guarda e non si cambia.
    const bloccato = () => campo.disabled || campo.readOnly || new URLSearchParams(location.search).has('docente');
    campo.addEventListener('beforeinput', e => e.preventDefault());
    function aggiorna() {
      const n = righe().length;
      togli.hidden = !n;
      prova.disabled = togli.disabled = bloccato();
      campo.rows = Math.max(3, n * 5);
    }
    function scrivi(valore) {
      campo.value = valore;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      aggiorna();
    }
    const messaggio = (testo, tipo) => {
      esito.replaceChildren(el('p', 'mappa-messaggio', testo));
      esito.dataset.stato = tipo;
    };

    prova.addEventListener('click', () => {
      if (bloccato()) return;
      const manca = Object.keys(scelte).filter(v => !stato[v]);
      if (manca.length) return messaggio('Scegli ancora: ' + manca.map(v => VOCI[v].nome.toLowerCase()).join(', ') + '.', 'vuoto');
      const st = { risorsa: 'nessuna', attivita: abbinata[stato.dove], ...stato };
      const no = impossibile(st);
      if (no) return messaggio('Così non si può fare. ' + no, 'vuoto');
      if (righe().length >= massimo) return messaggio('Hai già registrato ' + massimo + ' prove. Per farne un’altra cancella l’ultima.', 'vuoto');
      const cosa = Object.keys(scelte).map(v => VOCI[v].nome + ': ' + VOCI[v][stato[v]]).join(' · ')
        + (scelte.attivita ? '' : ' · Attività: ' + VOCI.attivita[st.attivita]);
      const gia = righe().findIndex(r => r.includes('. ' + cosa + '.\n'));
      if (gia >= 0) return messaggio('Questa organizzazione l’hai già provata: è la prova ' + (gia + 1) + '. Cambia almeno una scelta.', 'vuoto');
      const si = [], fuori = [];
      persone.forEach(id => {
        const perche = OSTACOLO[id](st);
        (perche ? fuori : si).push(perche ? [id, perche] : [id]);
        spilli[id].setAttribute('class', 'mappa-spillo ' + (perche ? 'fuori' : 'viene'));
        spilli[id].querySelector('.mappa-segno').textContent = perche ? '✕' : '✓';
      });
      const nomi = l => l.map(([id]) => PERSONE[id].nome).join(', ') || 'nessuno';
      const a = el('div', 'mappa-si'), b = el('div', 'mappa-no');
      a.append(el('h4', null, '✓ Possono venire: ' + si.length + ' su ' + persone.length), el('p', null, nomi(si) + '.'));
      b.append(el('h4', null, '✕ Restano fuori'));
      const ul = el('ul');
      fuori.forEach(([id, perche]) => { const li = el('li'); li.append(el('strong', null, PERSONE[id].nome + ': '), perche + '.'); ul.append(li); });
      b.append(fuori.length ? ul : el('p', null, 'Nessuno.'));
      esito.dataset.stato = 'fatto';
      esito.replaceChildren(a, b);
      scrivi([...righe(), `Prova ${righe().length + 1}. ${cosa}.\nPossono venire: ${nomi(si)}.\nRestano fuori: ${fuori.map(([id, p]) => PERSONE[id].nome + ' (' + p + ')').join('; ') || 'nessuno'}.`].join('\n\n'));
    });
    togli.addEventListener('click', () => {
      if (bloccato()) return;
      scrivi(righe().slice(0, -1).join('\n\n'));
      esito.replaceChildren();
      delete esito.dataset.stato;
      persone.forEach(id => { spilli[id].setAttribute('class', 'mappa-spillo'); spilli[id].querySelector('.mappa-segno').textContent = PERSONE[id].nome[0]; });
    });
    campo.addEventListener('input', aggiorna);
    window.addEventListener('mo:progress-restored', () => setTimeout(aggiorna, 0));
    aggiorna();
  });

  window.MOMappaPaese = { VOCI, OSTACOLO, impossibile, persone: Object.keys(PERSONE) };
})();
