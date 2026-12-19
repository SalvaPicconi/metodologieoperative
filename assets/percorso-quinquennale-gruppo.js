import { AreaAlunni } from './alunni-sessione.js?v=20261219dialogo-montagna';

import { competenze, gruppi } from './percorso-quinquennale-dati.js';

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
    input.setAttribute('form', 'scheda-gruppo');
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
  const condividi = elemento('group-share');
  const spunte = [...form.elements].filter(input => input.type === 'checkbox');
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
        stato('Per modificare il testo del gruppo rientra il portavoce. Puoi usare il tuo codice per vedere la montagna e aggiungere un ramo.');
        return;
      }
      if (!['nuovo', 'salvato'].includes(risultato.stato)) throw new Error('Risposta inattesa');
      const profilo = AreaAlunni.profiloSalvato();
      const identita = profilo?.pseudonimo ? `${profilo.classe}/${profilo.pseudonimo}` : '';
      const conservaModifiche = modificato && identita && identita === profiloCaricato && !sostituisci;
      campi.disabled = false;
      if (!conservaModifiche) {
        const selezioni = !profiloCaricato && !sostituisci ? spunte.filter(input => input.checked) : [];
        mostraScheda(risultato.dati);
        for (const input of selezioni) input.checked = true;
        modificato = JSON.stringify(datiScheda()) !== ultimoSalvataggio;
        aggiornaMontagna();
        versione = risultato.versione;
      }
      profiloCaricato = identita;
      form.hidden = false;
      conflitto = false;
      salva.disabled = false;
      condividi.disabled = false;
      stato();
      statoSalvataggio(modificato ? 'Modifiche da salvare.' : risultato.versione ? 'Lavoro ripreso.' : '');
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

  function aggiornaScheda() {
    if (!form.hidden) modificato = JSON.stringify(datiScheda()) !== ultimoSalvataggio;
    if (!conflitto && !inCorso) statoSalvataggio(modificato ? 'Modifiche da salvare.' : '');
    aggiornaMontagna();
  }
  form.addEventListener('input', aggiornaScheda);
  for (const input of spunte) input.addEventListener('input', aggiornaScheda);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.hidden || campi.disabled || inCorso || conflitto) return;
    const dati = datiScheda();
    if (!dati.nome || !dati.compagni) {
      statoSalvataggio('Inserite il nome del gruppo e i nomi dei compagni.');
      return;
    }
    const portaSullaMontagna = event.submitter === condividi;
    if (portaSullaMontagna && (!dati.sintesi || !dati.competenze.length)) {
      statoSalvataggio('Aggiungete l’esempio e spuntate almeno una competenza.');
      return;
    }
    inCorso = true;
    salva.disabled = true;
    condividi.disabled = true;
    elemento('group-logout').disabled = true;
    statoSalvataggio('Salvataggio…');
    let salvato = false;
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
        salvato = true;
        versione = esito.versione;
        ultimoSalvataggio = JSON.stringify(dati);
        modificato = JSON.stringify(datiScheda()) !== ultimoSalvataggio;
        if (portaSullaMontagna) {
          const risultato = await AreaAlunni.laboratorioSsasTappaPronta(numero, versione);
          statoSalvataggio(risultato.stato === 'condiviso'
            ? 'La vostra tappa è sulla montagna della classe.'
            : 'Il testo è salvato. Ricaricatelo prima di portarlo sulla montagna.');
        } else {
          statoSalvataggio(modificato ? 'Altre modifiche da salvare.' : 'Salvato online.');
        }
      } else {
        throw new Error('Risposta inattesa');
      }
    } catch (errore) {
      if (!AreaAlunni.attiva() || errore.hint === 'sessione') {
        chiediAccesso('La sessione è scaduta. Rientra con lo stesso codice, poi salva.');
      } else {
        statoSalvataggio(salvato
          ? 'Il lavoro è salvato. Riprova a portarlo sulla montagna.'
          : 'Salvataggio non riuscito. Le modifiche sono qui: riprova.');
      }
    } finally {
      inCorso = false;
      salva.disabled = conflitto;
      condividi.disabled = conflitto;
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
