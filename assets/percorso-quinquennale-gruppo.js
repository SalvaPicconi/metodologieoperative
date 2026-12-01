import { AreaAlunni } from './alunni-sessione.js?v=20261201-ssas';

const competenze = [
  'Progettazione e gestione dei servizi',
  'Cooperazione e lavoro di équipe',
  'Comunicazione e mediazione interculturale',
  'Cura dei bisogni di base',
  'Presa in carico socioassistenziale',
  'Sicurezza, igiene ed ergonomia',
  'Informazione, orientamento e accesso ai servizi',
  'Educazione e animazione',
  'Inclusione e sostegno delle fragilità',
  'Raccolta dati, monitoraggio e valutazione'
];

const gruppi = [
  {
    anno: 'Primo anno', titolo: 'Scoprire la persona', posizione: [665, 206, 817],
    azione: 'Immaginate una persona al primo giorno in una classe nuova. Scrivete un bisogno, un segnale che potete osservare e un gesto di accoglienza.',
    prodotto: 'Riportate il bisogno, il gesto scelto e le competenze che avete usato.',
    base: 'Il benessere dipende dal corpo, dalle emozioni e dalle relazioni. Per capire un bisogno partiamo da ciò che osserviamo e ascoltiamo.',
    esempio: 'Una persona resta in disparte. Le chiediamo se vuole unirsi e le spieghiamo come funziona il gioco.',
    fonti: 'Dal curricolo: Scienze umane e sociali, Scienze integrate, Scienze motorie e Metodologie Operative. Per approfondire il sé nelle relazioni: George H. Mead.',
    conoscenze: ['Bisogni di base', 'Emozioni e relazioni', 'Benessere del corpo e della persona', 'Osservazione di un comportamento'],
    comp: [2, 3, 4, 5]
  },
  {
    anno: 'Secondo anno', titolo: 'Comprendere gli altri', posizione: [560, 546, 719],
    azione: 'Simulate un dialogo. Una persona chiede come arrivare a un servizio e riceve una risposta troppo tecnica. Riscrivetela con parole semplici e controllate che sia chiara.',
    prodotto: 'Scrivete la risposta prima e dopo. Indicate quali competenze vi sono servite.',
    base: 'Comunicare significa scegliere parole e gesti adatti a chi ascolta. L’ascolto e la riformulazione aiutano a superare incomprensioni e pregiudizi.',
    esempio: 'Al posto di «presenta l’istanza allo sportello» scriviamo «consegna la domanda allo sportello del Comune».',
    fonti: 'Dal curricolo: Scienze umane e sociali, Italiano, Inglese, Spagnolo, Storia e Geografia, Diritto ed Economia. Per approfondire il significato dei racconti: Jerome Bruner.',
    conoscenze: ['Comunicazione verbale e non verbale', 'Ascolto e riformulazione', 'Stereotipi e pregiudizi', 'Informazioni sui servizi del territorio'],
    comp: [1, 2, 3, 7]
  },
  {
    anno: 'Terzo anno', titolo: 'Conoscere salute e servizi', posizione: [385, 234, 533],
    azione: 'Ideate una breve attività di prevenzione per bambini. Scegliete il rischio da ridurre, il gesto da insegnare e un segnale per capire se i bambini lo hanno imparato.',
    prodotto: 'Disegnate o scrivete tre passaggi. Indicate il rischio, il gesto e che cosa osserverete.',
    base: 'La prevenzione primaria riduce i rischi prima che insorga un problema. Un’attività educativa richiede un obiettivo e qualcosa di osservabile.',
    esempio: 'Mostriamo quando lavare le mani. Alla fine della prova osserviamo se i bambini riconoscono i momenti in cui farlo.',
    fonti: 'Dal curricolo: Igiene e cultura medico-sanitaria, Psicologia, Metodologie Operative e Matematica. Per approfondire il modello biopsicosociale della salute: George L. Engel.',
    conoscenze: ['Prevenzione primaria', 'Igiene e promozione della salute', 'Gioco e apprendimento nell’infanzia', 'Osservazione dei risultati'],
    comp: [4, 5, 6, 8, 9, 10]
  },
  {
    anno: 'Quarto anno', titolo: 'Imparare a prendersi cura', posizione: [253, 506, 404],
    azione: 'Una persona anziana vuole versarsi l’acqua, ma il bicchiere è troppo in alto. Simulate il dialogo, poi disegnate o descrivete come rendereste il bicchiere raggiungibile.',
    prodotto: 'Scrivete che cosa chiedete, che cosa cambiate e che cosa la persona potrà fare da sola.',
    base: 'La relazione d’aiuto parte dall’ascolto. Sostenere l’autonomia significa rimuovere un ostacolo e lasciare alla persona ciò che può fare da sé.',
    esempio: 'Chiediamo dove preferisce tenere il bicchiere. Insieme scegliamo un ripiano raggiungibile, così può prenderlo quando vuole.',
    fonti: 'Dal curricolo: Psicologia, Igiene e cultura medico-sanitaria, Metodologie Operative e Piano assistenziale individualizzato. Per approfondire l’ascolto centrato sulla persona: Carl Rogers.',
    conoscenze: ['Ascolto nella relazione d’aiuto', 'Autonomia e attività quotidiane', 'Barriere e facilitatori', 'Sicurezza degli ambienti e ausili'],
    comp: [3, 4, 5, 6, 9]
  },
  {
    anno: 'Quinto anno', titolo: 'Agire professionalmente', posizione: [106, 355, 254],
    azione: 'Il centro diurno vuole coinvolgere più persone in un’attività. In équipe decidete un obiettivo, un’azione, chi se ne occupa e come capirete se è servita.',
    prodotto: 'Mettete sul rotolo uno schema con obiettivo, azione, responsabile e indicatore.',
    base: 'Un progetto parte da un bisogno. L’équipe decide compiti e risorse, tutela i diritti e usa gli indicatori per verificare i risultati.',
    esempio: 'Cambiamo orario e prevediamo attività accessibili. Dopo due incontri contiamo quante persone che prima restavano fuori hanno partecipato.',
    fonti: 'Dal curricolo: Metodologie Operative, Psicologia, Diritto, Economia e Tecnica amministrativa, Matematica e Italiano. Per riflettere sulle decisioni durante e dopo l’azione: Donald Schön.',
    conoscenze: ['Bisogno, obiettivo e intervento', 'Ruoli e responsabilità in équipe', 'Diritti, accessibilità e riservatezza', 'Indicatori di attività e di risultato'],
    comp: [1, 2, 5, 9, 10]
  },
  {
    anno: 'La cima', titolo: 'Dopo il diploma', posizione: [12, 426, 176],
    azione: 'Disegnate quattro frecce dalla cima: università, lavoro, formazione professionale e Istituti tecnologici superiori (ITS Academy). Scegliete un esempio per ogni strada.',
    prodotto: 'Scrivete sotto ogni freccia un esempio. Per due strade aggiungete un primo passo o un requisito da verificare.',
    base: 'Il diploma apre più strade. Ogni scelta parte da una domanda concreta: che cosa mi interessa, quali requisiti servono e qual è il primo passo?',
    esempio: 'Per Infermieristica consultiamo il bando del corso. Per la qualifica di Operatore socio-sanitario (OSS) cerchiamo un percorso riconosciuto dalla Regione.',
    fonti: 'Competenze professionali e orientamento nel curricolo d’istituto. Per immaginare più sé possibili: Hazel Markus e Paula Nurius.',
    conoscenze: ['Percorsi universitari', 'Contesti di lavoro e requisiti', 'Qualifiche professionali', 'Istituti tecnologici superiori e bandi'],
    comp: [3, 7, 10]
  }
];

const tappa = new URLSearchParams(location.search).get('tappa');
if (/^[1-6]$/.test(tappa ?? '')) {
  avviaScheda(Number(tappa), gruppi[Number(tappa) - 1]);
} else {
  document.querySelector('[data-missing-group]').hidden = false;
}

function avviaScheda(numero, gruppo) {
  const page = document.querySelector('[data-group-page]');
  const elemento = nome => page.querySelector(`[data-${nome}]`);
  const testi = {
    'group-year': `Gruppo ${numero} · ${gruppo.anno}`,
    'group-title': gruppo.titolo,
    'group-number': numero === 6 ? '✦' : numero,
    'group-action': gruppo.azione,
    'group-product': gruppo.prodotto,
    'group-base': gruppo.base,
    'group-example': gruppo.esempio,
    'group-source': gruppo.fonti
  };
  for (const [nome, testo] of Object.entries(testi)) elemento(nome).textContent = testo;

  document.title = `${gruppo.titolo} · La strada delle competenze`;
  page.classList.add(`road-stage-${numero}`);
  const art = page.querySelector('.road-piece-art');
  const [inizio, x, y] = gruppo.posizione;
  art.style.setProperty('--piece-shift', `${-inizio / 1010 * 100}%`);
  art.style.setProperty('--piece-pin-x', `${x / 780 * 100}%`);
  art.style.setProperty('--piece-pin-y', `${(y - inizio) / 320 * 100}%`);
  elemento('group-future').hidden = numero !== 6;

  function aggiungiScelta(lista, nome, valore, testo) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const span = document.createElement('span');
    input.type = 'checkbox';
    input.name = nome;
    input.value = valore;
    span.textContent = testo;
    label.append(input, span);
    lista.append(label);
  }

  gruppo.conoscenze.forEach((testo, indice) => {
    aggiungiScelta(elemento('group-knowledge'), 'conoscenze', `K${indice + 1}`, testo);
  });
  competenze.forEach((testo, indice) => {
    const codice = `C${indice + 1}`;
    const visibili = gruppo.comp.includes(indice + 1);
    aggiungiScelta(elemento(visibili ? 'group-skills' : 'group-other-skills'), 'competenze', codice, `${codice} · ${testo}`);
  });

  const figura = page.querySelector('.road-piece');
  const anteprima = figura.cloneNode(true);
  anteprima.querySelector('figcaption').removeAttribute('aria-live');
  elemento('piece-preview').append(anteprima);
  page.hidden = false;
  collegaScheda(numero, elemento, [figura, anteprima]);
}

function collegaScheda(numero, elemento, figure) {
  const form = elemento('group-form');
  const campi = elemento('group-fields');
  const accesso = elemento('group-access');
  const login = elemento('group-login');
  const sessione = elemento('group-session');
  const ricarica = elemento('group-reload');
  const salva = elemento('group-save');
  const spunte = [...form.querySelectorAll('input[type="checkbox"]')];
  let versione = 0;
  let ultimoSalvataggio = '';
  let profiloCaricato = '';
  let modificato = false;
  let inCorso = false;
  let conflitto = false;

  function stato(testo = '') {
    elemento('group-status').textContent = testo;
    elemento('group-status').hidden = !testo;
  }

  function statoSalvataggio(testo = '') {
    elemento('group-save-status').textContent = testo;
  }

  function datiScheda() {
    const values = new FormData(form);
    return {
      nome: values.get('nome')?.trim() || '',
      compagni: values.get('compagni')?.trim() || '',
      competenze: values.getAll('competenze').sort(),
      conoscenze: values.getAll('conoscenze').sort(),
      sintesi: values.get('sintesi')?.trim() || ''
    };
  }

  function aggiornaMontagna() {
    const conoscenze = spunte.filter(input => input.checked && input.name === 'conoscenze').length;
    const competenze = spunte.filter(input => input.checked && input.name === 'competenze').length;
    const totale = conoscenze + competenze;
    const livello = `${[0, 29, 55, 78, 100][Math.min(4, totale)]}%`;
    const testo = totale
      ? [conoscenze === 1 ? '1 conoscenza' : `${conoscenze} conoscenze`, competenze === 1 ? '1 competenza' : `${competenze} competenze`].join(' · ')
      : 'Spuntate le voci usate per illuminare il vostro tratto.';
    for (const figura of figure) {
      const tratto = figura.querySelector('.road-piece-art');
      tratto.style.setProperty('--piece-level', livello);
      tratto.classList.toggle('road-piece-started', totale > 0);
      figura.querySelector('figcaption').textContent = testo;
    }
  }

  function mostraScheda(record) {
    form.reset();
    for (const nome of ['nome', 'compagni', 'sintesi']) form.elements[nome].value = record?.[nome] || '';
    for (const input of spunte) input.checked = (record?.[input.name] ?? []).includes(input.value);
    const altriSelezionati = elemento('group-other-skills').querySelector(':checked');
    elemento('group-other-skills').closest('details').open = Boolean(altriSelezionati);
    ultimoSalvataggio = JSON.stringify(datiScheda());
    modificato = false;
    aggiornaMontagna();
  }

  function etichettaSessione() {
    const classe = AreaAlunni.profiloSalvato()?.classe;
    elemento('group-session-label').textContent = classe ? `Scheda del gruppo ${numero} · ${classe}` : `Scheda del gruppo ${numero}`;
  }

  function chiediAccesso(testo = '') {
    form.hidden = true;
    campi.disabled = true;
    accesso.hidden = false;
    sessione.hidden = true;
    ricarica.hidden = true;
    stato(testo);
  }

  async function carica({ sostituisci = false } = {}) {
    accesso.hidden = true;
    sessione.hidden = false;
    form.hidden = true;
    campi.disabled = true;
    elemento('group-logout').disabled = true;
    ricarica.hidden = true;
    etichettaSessione();
    stato('Caricamento della scheda…');
    try {
      const risultato = await AreaAlunni.laboratorioSsasApri(numero);
      if (risultato.stato === 'occupato') {
        mostraScheda(null);
        stato('Un altro portavoce ha già salvato questa scheda. Entrate con lui per riprendere il lavoro.');
        return;
      }
      if (!['nuovo', 'salvato'].includes(risultato.stato)) throw new Error('Risposta inattesa');
      const profilo = AreaAlunni.profiloSalvato();
      const identita = profilo?.pseudonimo ? `${profilo.classe}/${profilo.pseudonimo}` : '';
      const conservaModifiche = modificato && identita && identita === profiloCaricato && !sostituisci;
      campi.disabled = false;
      if (!conservaModifiche) {
        mostraScheda(risultato.dati);
        versione = risultato.versione;
      }
      profiloCaricato = identita;
      form.hidden = false;
      conflitto = false;
      salva.disabled = false;
      stato();
      statoSalvataggio(conservaModifiche ? 'Modifiche da salvare.' : risultato.versione ? 'Lavoro ripreso.' : '');
    } catch (errore) {
      if (!AreaAlunni.attiva() || errore.hint === 'sessione') {
        chiediAccesso('Entrate con il codice del portavoce per riprendere la scheda.');
      } else {
        stato(errore.hint === 'classe' ? 'Questa scheda è riservata alle classi quinte.' : 'La scheda non si è caricata. Riprova.');
        ricarica.hidden = errore.hint === 'classe';
        ricarica.textContent = 'Riprova il caricamento';
      }
    } finally {
      elemento('group-logout').disabled = false;
    }
  }

  login.addEventListener('submit', async event => {
    event.preventDefault();
    const bottone = login.querySelector('button');
    bottone.disabled = true;
    stato('Verifica del codice…');
    try {
      const valori = new FormData(login);
      const esito = await AreaAlunni.accedi(valori.get('classe').trim(), valori.get('codice').trim());
      login.elements.codice.value = '';
      if (esito === 'ok') await carica();
      else stato(esito === 'troppi_tentativi' ? 'Troppi tentativi. Riprovate più tardi.' : 'Classe o codice non riconosciuti. Ricontrollate i dati.');
    } catch {
      stato('Connessione non disponibile. Riprova.');
    } finally {
      bottone.disabled = false;
    }
  });

  elemento('group-logout').addEventListener('click', async () => {
    if (modificato && !window.confirm('Uscire senza salvare le modifiche?')) return;
    elemento('group-logout').disabled = true;
    modificato = false;
    mostraScheda(null);
    profiloCaricato = '';
    versione = 0;
    await AreaAlunni.esci();
    elemento('group-logout').disabled = false;
    chiediAccesso();
  });

  form.addEventListener('input', () => {
    modificato = JSON.stringify(datiScheda()) !== ultimoSalvataggio;
    if (!conflitto && !inCorso) statoSalvataggio(modificato ? 'Modifiche da salvare.' : '');
    aggiornaMontagna();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (inCorso || conflitto) return;
    const dati = datiScheda();
    if (!dati.nome || !dati.compagni) {
      statoSalvataggio('Inserite il nome del gruppo e i nomi dei compagni.');
      return;
    }
    inCorso = true;
    salva.disabled = true;
    elemento('group-logout').disabled = true;
    statoSalvataggio('Salvataggio…');
    try {
      const esito = await AreaAlunni.laboratorioSsasSalva(numero, dati, versione);
      if (esito.stato === 'occupato') {
        form.hidden = true;
        campi.disabled = true;
        mostraScheda(null);
        stato('Questa scheda è stata assegnata a un altro portavoce. Riprendete il lavoro insieme a lui.');
      } else if (esito.stato === 'modificato') {
        conflitto = true;
        ricarica.hidden = false;
        ricarica.textContent = 'Ricarica la versione salvata';
        statoSalvataggio('Una versione più recente è stata salvata su un altro dispositivo.');
      } else if (esito.stato === 'salvato') {
        versione = esito.versione;
        ultimoSalvataggio = JSON.stringify(dati);
        modificato = JSON.stringify(datiScheda()) !== ultimoSalvataggio;
        statoSalvataggio(modificato ? 'Altre modifiche da salvare.' : 'Salvato online.');
      } else {
        throw new Error('Risposta inattesa');
      }
    } catch (errore) {
      if (!AreaAlunni.attiva() || errore.hint === 'sessione') {
        chiediAccesso('La sessione è scaduta. Rientra con lo stesso codice, poi salva.');
      } else {
        statoSalvataggio('Salvataggio non riuscito. Le modifiche sono qui: riprova.');
      }
    } finally {
      inCorso = false;
      salva.disabled = conflitto;
      elemento('group-logout').disabled = false;
    }
  });

  ricarica.addEventListener('click', () => {
    if (!modificato || !conflitto || window.confirm('Sostituire le modifiche con la versione salvata?')) {
      void carica({ sostituisci: true });
    }
  });

  window.addEventListener('beforeunload', event => {
    if (modificato || inCorso) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

  if (AreaAlunni.attiva()) void carica();
}
