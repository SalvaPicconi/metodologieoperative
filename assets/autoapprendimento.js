// Pagine di autoapprendimento: esercizi, riscontro e salvataggio (dal modello «Riconfigurare la disabilità»).
(() => {
  const namespace = 'metodologie-operative:' + document.body.dataset.percorso + ':';
  const vistaDocente = new URLSearchParams(location.search).has('docente');
  const status = document.getElementById('stato-risposte');
  let storageAvailable = true;

  try {
    localStorage.setItem(namespace + 'disponibile', '1');
    localStorage.removeItem(namespace + 'disponibile');
  } catch (error) {
    storageAvailable = false;
    status.hidden = false;
    status.textContent = 'Il salvataggio in questo browser non è disponibile.';
  }

  function read(key) {
    if (vistaDocente || !storageAvailable) return null;
    return localStorage.getItem(namespace + key);
  }

  // Ogni risposta resta anche nel browser e avvisa il salvataggio sul sito (assets/progress-global.js),
  // che la invia con classe e codice dell'alunno (25/11/2026).
  function avvisaSito() {
    document.getElementById('contenuto')?.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function save(key, value, silenzioso) {
    if (vistaDocente || !storageAvailable) return;
    try {
      localStorage.setItem(namespace + key, value);
    } catch (error) {
      status.hidden = false;
      status.textContent = 'Il browser non ha salvato l’ultima risposta.';
    }
    if (!silenzioso) avvisaSito();
  }

  function chiavi() {
    return [
      ...Array.from(document.querySelectorAll('[data-risposta-aperta]'), field => field.name),
      ...Array.from(document.querySelectorAll('.verifica-attiva, .scopri-attiva'), activity => activity.dataset.chiave),
    ].filter(Boolean);
  }

  // Sul sito vanno le frasi scelte dall'alunno, non le sigle interne di tessere e schede: chi corregge le legge
  // subito. Nel browser restano le sigle; al ritorno si riconoscono sia le frasi sia i salvataggi vecchi (26/12/2026).
  const riga = nodo => (nodo?.textContent ?? '').replace(/\s+/g, ' ').trim();

  function vocabolario(key) {
    const activity = Array.from(document.querySelectorAll('.verifica-attiva[data-tipo="abbinamento"], .scopri-attiva'))
      .find(node => node.dataset.chiave === key);
    if (!activity) return null;
    const posti = Array.from(activity.querySelectorAll('[data-posizione]'), button => ({
      nome: riga(button.previousElementSibling), attesa: button.dataset.attesa,
    }));
    const voci = new Map(Array.from(activity.querySelectorAll('[data-carta], [data-domanda]'),
      button => [button.dataset.carta ?? button.dataset.domanda, riga(button)]));
    return { posti, voci };
  }

  function elenco(value) {
    try {
      const lista = JSON.parse(value);
      return Array.isArray(lista) ? lista : null;
    } catch { return null; }
  }

  function inFrasi(key, value) {
    const v = vocabolario(key);
    const lista = v && elenco(value);
    if (!lista) return value;
    return JSON.stringify(lista.map((sigla, i) => {
      if (!v.voci.has(sigla)) return sigla;
      if (!v.posti.length) return 'Ha aperto: ' + v.voci.get(sigla);
      const posto = v.posti[i];
      return posto.nome + ': ' + v.voci.get(sigla) + (posto.attesa === sigla ? ' [giusto]' : ' [da rivedere]');
    }));
  }

  function inSigle(key, value) {
    const v = vocabolario(key);
    const lista = v && elenco(value);
    if (!lista) return value;
    return JSON.stringify(lista.map((frase, i) => {
      if (typeof frase !== 'string' || v.voci.has(frase)) return frase;
      const inizio = v.posti.length ? v.posti[i]?.nome + ': ' : 'Ha aperto: ';
      const testo = (frase.startsWith(inizio) ? frase.slice(inizio.length) : frase).replace(/ \[(giusto|da rivedere)\]$/, '');
      return Array.from(v.voci).find(([, voce]) => voce === testo)?.[0] ?? frase;
    }));
  }

  // Ponte con il salvataggio sul sito: raccoglie le risposte del browser e, al ritorno, riporta nel browser
  // quelle salvate sul sito.
  window.MOAutoapprendimento = {
    raccogli() {
      const dati = {};
      chiavi().forEach(key => {
        const value = read(key);
        if (value !== null && value !== '') dati[key] = inFrasi(key, value);
      });
      return dati;
    },
    scrivi(dati) {
      let cambiato = false;
      chiavi().forEach(key => {
        const value = typeof dati[key] === 'string' ? inSigle(key, dati[key]) : '';
        if (value === (read(key) ?? '')) return;
        cambiato = true;
        if (value) save(key, value, true);
        else if (storageAvailable) localStorage.removeItem(namespace + key);
      });
      return cambiato;
    },
    // Stesse risposte, anche se una copia ha le frasi e l'altra le sigle: aprire la pagina non deve risalvarle.
    uguali: (a, b) => chiavi().every(key => inSigle(key, a[key] ?? '') === inSigle(key, b[key] ?? '')),
    avvisaSito,
  };

  function normalize(answer) {
    return answer.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('it')
      // «8,8 %», «8,8 per cento» e «circa 8,8%» valgono come «8,8%» (29/12/2026).
      .replace(/\s*(?:%|per\s*cento\b)/g, '%')
      .replace(/^\s*circa\s+(?=\d)/, '')
      .replace(/[.,;:!?«»“”"]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function gradedFeedback(output, state, text) {
    output.dataset.stato = state;
    output.textContent = text;
  }

  function clearFeedback(output) {
    output.textContent = '';
    delete output.dataset.stato;
  }

  function choiceExercise(activity, output, stored) {
    const options = Array.from(activity.querySelectorAll('input[type="radio"]'));
    options.forEach(option => {
      option.checked = option.value === stored;
      option.addEventListener('change', () => {
        save(activity.dataset.chiave, option.value);
        clearFeedback(output);
      });
    });
    return () => {
      const answer = options.find(option => option.checked);
      if (!answer) {
        gradedFeedback(output, 'vuoto', 'Seleziona una risposta.');
      } else if (answer.hasAttribute('data-corretta')) {
        gradedFeedback(output, 'corretto', 'Corretto. ' + activity.dataset.spiegazione);
      } else {
        gradedFeedback(output, 'riprova', 'Non ancora. ' + answer.dataset.commento);
      }
    };
  }

  function wordExercise(activity, output, stored, checkButton) {
    const input = activity.querySelector('input[type="text"]');
    const accepted = input.dataset.accettate.split('|').map(normalize);
    input.value = stored ?? '';
    input.addEventListener('input', () => {
      save(activity.dataset.chiave, input.value);
      clearFeedback(output);
    });
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      checkButton.click();
    });
    return () => {
      const answer = normalize(input.value);
      if (!answer) {
        gradedFeedback(output, 'vuoto', 'Scrivi il termine richiesto.');
      } else if (accepted.includes(answer)) {
        gradedFeedback(output, 'corretto', 'Corretto. ' + activity.dataset.spiegazione);
      } else {
        gradedFeedback(output, 'riprova', 'Non ancora. ' + activity.dataset.indizio);
      }
    };
  }

  function placementExercise(activity, output, stored) {
    const cards = new Map(Array.from(activity.querySelectorAll('[data-carta]'),
      button => [button.dataset.carta, button]));
    const targetButtons = Array.from(activity.querySelectorAll('[data-posizione]'));
    const targets = targetButtons.map(button => ({
      button,
      label: button.previousElementSibling.textContent,
      text: button.querySelector('[data-testo-posizione]'),
      status: button.nextElementSibling,
    }));
    const actionStatus = activity.querySelector('[data-stato-carte]');
    const removeButton = activity.querySelector('[data-rimuovi]');
    const positions = Array(targets.length).fill(null);
    let selected = null;
    let dragging = null;

    function restorePositions(answer) {
      positions.fill(null);
      try {
        const saved = JSON.parse(inSigle(activity.dataset.chiave, answer));
        if (Array.isArray(saved) && saved.length === positions.length) {
          saved.forEach((value, index) => {
            if (cards.has(value) && !positions.includes(value)) positions[index] = value;
          });
        }
      } catch (error) {
        // A value from an earlier version may use a different format.
      }
    }

    if (vistaDocente) {
      // Gli abbinamenti non sono campi del modulo. Mostra le tessere dell’elaborato caricato dal sito.
      window.addEventListener('mo:progress-restored', event => {
        restorePositions(event.detail.data?.[activity.dataset.chiave]);
        render();
      });
    } else {
      restorePositions(stored);
    }

    function render() {
      cards.forEach((card, value) => {
        card.hidden = positions.includes(value);
        card.setAttribute('aria-pressed', String(selected === value));
      });
      targets.forEach((target, index) => {
        const value = positions[index];
        target.text.textContent = value ? cards.get(value).textContent : 'Metti qui una tessera';
        target.button.draggable = Boolean(value) && !vistaDocente && !activity.dataset.moRispostaCorretta;
        target.button.setAttribute('aria-pressed', String(value !== null && selected === value));
      });
      removeButton.disabled = selected === null || !positions.includes(selected);
    }

    function select(value) {
      selected = selected === value ? null : value;
      actionStatus.textContent = selected
        ? 'Selezionato: ' + cards.get(selected).textContent + ' Scegli una posizione.'
        : 'Selezione annullata.';
      render();
    }

    function clearResults() {
      clearFeedback(output);
      targets.forEach(target => {
        target.status.textContent = '';
        delete target.status.dataset.stato;
      });
    }

    function commitChange(message) {
      selected = null;
      save(activity.dataset.chiave, JSON.stringify(positions));
      clearResults();
      render();
      actionStatus.textContent = message;
    }

    function place(value, index) {
      if (vistaDocente || activity.dataset.moRispostaCorretta) return;
      const origin = positions.indexOf(value);
      if (origin === index) {
        select(value);
        return;
      }
      const displaced = positions[index];
      positions[index] = value;
      if (origin >= 0) positions[origin] = displaced;
      commitChange('Inserito in «' + targets[index].label + '».');
    }

    cards.forEach((button, value) => button.addEventListener('click', () => select(value)));
    targets.forEach(({ button }, index) => {
      button.addEventListener('click', () => {
        if (selected) {
          place(selected, index);
        } else if (positions[index]) {
          select(positions[index]);
        } else {
          actionStatus.textContent = 'Seleziona prima un concetto.';
        }
      });
      button.addEventListener('dragover', event => {
        if (dragging === null) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      });
      button.addEventListener('drop', event => {
        if (dragging === null) return;
        event.preventDefault();
        place(dragging, index);
        dragging = null;
      });
    });

    activity.addEventListener('dragstart', event => {
      const origin = event.target.closest('[data-carta], [data-posizione]');
      const value = origin?.dataset.carta ?? positions[Number(origin?.dataset.posizione)];
      if (!cards.has(value)) return;
      dragging = value;
      event.dataTransfer.setData('text/plain', value);
      event.dataTransfer.effectAllowed = 'move';
    });
    activity.addEventListener('dragend', () => { dragging = null; });

    removeButton.addEventListener('click', () => {
      const origin = positions.indexOf(selected);
      if (origin < 0) return;
      const restored = cards.get(selected);
      positions[origin] = null;
      commitChange('Il concetto è tornato tra quelli disponibili.');
      restored.focus();
    });
    render();

    return (soloSvolti = false) => {
      const complete = positions.every(Boolean);
      let correctCount = 0;
      let compilate = 0;
      targets.forEach((target, index) => {
        const value = positions[index];
        if (value) compilate++;
        const isCorrect = value === target.button.dataset.attesa;
        if (isCorrect) correctCount++;
        target.status.dataset.stato = isCorrect ? 'corretto' : value || !soloSvolti ? 'riprova' : '';
        target.status.textContent = isCorrect ? 'Corretto' : value ? 'Da rivedere' : soloSvolti ? '' : 'Da completare';
      });

      if (correctCount === positions.length) {
        gradedFeedback(output, 'corretto', 'Corretto. ' + activity.dataset.spiegazione);
      } else if (soloSvolti && compilate) {
        gradedFeedback(output, correctCount === compilate ? 'corretto' : 'riprova',
          correctCount + ' su ' + compilate + ' posizioni compilate corrette. ' + activity.dataset.spiegazione);
      } else if (!complete) {
        gradedFeedback(output, 'vuoto', 'Completa le posizioni vuote. ' + activity.dataset.indizio);
      } else {
        gradedFeedback(output, 'riprova', correctCount + ' su ' + positions.length + ' in posizione corretta. ' + activity.dataset.indizio);
      }
    };
  }

  document.querySelectorAll('[data-risposta-aperta]').forEach(field => {
    field.value = read(field.name) ?? '';
    field.addEventListener('input', () => save(field.name, field.value));
  });

  // Domande da scegliere: se ne possono aprire solo alcune, poi si può ricominciare.
  document.querySelectorAll('.scopri-attiva').forEach(activity => {
    const voci = Array.from(activity.querySelectorAll('[data-domanda]'));
    const massimo = Number(activity.dataset.massimo);
    const conto = activity.querySelector('[data-conto]');
    const daCapo = activity.querySelector('[data-da-capo]');
    let aperte = [];
    function leggi(testo) {
      try {
        const lista = JSON.parse(inSigle(activity.dataset.chiave, testo));
        aperte = Array.isArray(lista) ? lista.filter(v => voci.some(n => n.dataset.domanda === v)).slice(0, massimo) : [];
      } catch { aperte = []; }
    }
    function disegna() {
      const finite = aperte.length >= massimo;
      const bloccata = vistaDocente || Boolean(activity.dataset.moRispostaCorretta);
      voci.forEach(bottone => {
        const aperta = aperte.includes(bottone.dataset.domanda);
        bottone.setAttribute('aria-expanded', String(aperta));
        bottone.disabled = bloccata || (finite && !aperta);
        document.getElementById(bottone.getAttribute('aria-controls')).hidden = !aperta;
      });
      daCapo.disabled = bloccata || !aperte.length;
      const restano = massimo - aperte.length;
      conto.textContent = finite ? (activity.dataset.finito || 'Hai finito le domande. Lavora con ciò che hai scoperto.')
        : activity.dataset.resta ? activity.dataset.resta.replace('#', restano)
        : restano === 1 ? 'Puoi fare ancora una domanda.' : 'Puoi fare ancora ' + restano + ' domande.';
    }
    voci.forEach(bottone => bottone.addEventListener('click', () => {
      if (aperte.includes(bottone.dataset.domanda) || aperte.length >= massimo) return;
      aperte.push(bottone.dataset.domanda);
      save(activity.dataset.chiave, JSON.stringify(aperte));
      disegna();
    }));
    daCapo.addEventListener('click', () => {
      aperte = [];
      save(activity.dataset.chiave, '');
      disegna();
      voci[0].focus();
    });
    if (vistaDocente) {
      window.addEventListener('mo:progress-restored', event => { leggi(event.detail.data?.[activity.dataset.chiave]); disegna(); });
    } else {
      leggi(read(activity.dataset.chiave));
      window.addEventListener('mo:correzione-applicata', event => {
        if (!event.detail.commenti.some(n => n.campo === activity.dataset.chiave)) return;
        activity.dataset.moRispostaCorretta = '1';
        disegna();
      });
    }
    disegna();
  });

  document.querySelectorAll('.verifica-attiva').forEach(activity => {
    activity.dataset.moEsitoProprio = '1';
    const output = activity.querySelector('[data-esito]');
    const checkButton = activity.querySelector('[data-controlla]');
    const stored = read(activity.dataset.chiave);
    const kind = activity.dataset.tipo;
    let check;
    if (kind === 'scelta') check = choiceExercise(activity, output, stored);
    if (kind === 'completamento') check = wordExercise(activity, output, stored, checkButton);
    if (kind === 'abbinamento') check = placementExercise(activity, output, stored);
    checkButton.addEventListener('click', () => check());
    function mostraCorrezione(dato) {
      if (!dato) return;
      if (kind === 'abbinamento') {
        try { if (!JSON.parse(dato).some(Boolean)) return; } catch { return; }
      }
      check(true);
      activity.dataset.moRispostaCorretta = '1';
      activity.querySelectorAll('button, input[type="radio"]').forEach(n => { n.disabled = true; n.draggable = false; });
      activity.querySelectorAll('input[type="text"]').forEach(n => { n.readOnly = true; });
    }
    if (vistaDocente) {
      activity.querySelectorAll('button').forEach(n => { n.disabled = true; });
      window.addEventListener('mo:progress-restored', event => mostraCorrezione(event.detail.data?.[activity.dataset.chiave]));
    } else {
      window.addEventListener('mo:correzione-applicata', event => {
        if (event.detail.commenti.some(n => n.campo === activity.dataset.chiave)) mostraCorrezione(read(activity.dataset.chiave));
      });
    }
    // La soluzione statica resta disponibile senza JavaScript.
    const solution = activity.querySelector(':scope > details.approfondimento');
    if (solution) solution.hidden = true;
  });
})();

// Collegamento con il salvataggio del sito (classe e codice): uguale per tutte le pagine di autoapprendimento.
window.MO_PROGRESS_CONFIG = {
  pagePath: '/' + document.body.dataset.percorso,
  inputSelector: 'main textarea, main input',
  autoSave: true, autoSaveDebounceMs: 7000, autoSaveMinIntervalMs: 20000, autoSaveJitterMs: 3000,
  onBeforeSave: () => window.MOAutoapprendimento.raccogli(),
  onRestore: saved => {
    const R = window.MOAutoapprendimento;
    const parametri = new URLSearchParams(location.search);
    if (parametri.has('docente') || parametri.has('correzione')) return saved;
    const sulSito = saved && typeof saved === 'object' ? saved : {};
    if (Object.keys(sulSito).length && R.scrivi(sulSito)) {
      // Risposte salvate da un altro dispositivo: la pagina si ricarica una volta per mostrarle.
      const chiave = 'mo-ricaricata:' + document.body.dataset.percorso;
      try {
        if (!sessionStorage.getItem(chiave)) {
          sessionStorage.setItem(chiave, '1');
          location.reload();
          return false;
        }
      } catch { }
    }
    const nelBrowser = R.raccogli();
    if (Object.keys(nelBrowser).length && !R.uguali(nelBrowser, sulSito)) setTimeout(R.avvisaSito, 800);
    return nelBrowser;
  },
};
window.MO_IDENTITY_CONFIG = { message: 'Inserisci classe e codice personale. Puoi entrare come ospite per provare.', classPlaceholder: 'Classe (es. 4sb)', classPattern: '^[1-5][a-z]{1,2}$', classExample: '4sb', classErrorMessage: 'Scrivi la classe, per esempio 4sb.', stripWhitespaceInClass: true, storeClassLowercase: true, codePlaceholder: 'Codice (cognome + iniziale)', codePattern: '^[a-zà-ü]{2,}[a-z]$', codeErrorMessage: 'Usa cognome tutto minuscolo + iniziale del nome.', sanitizeCode: true, stripWhitespaceInCode: true, storeCodeLowercase: true, hideGenerator: true, guestAllowed: true, guestClassCode: 'ospite', guestStudentCode: 'ospite' };
