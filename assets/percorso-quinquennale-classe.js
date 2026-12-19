import { AreaAlunni } from './alunni-sessione.js?v=20261219dialogo-montagna';
import { competenze, gruppi } from './percorso-quinquennale-dati.js';

const simboli = { foglia: '❧', stella: '★', ponte: '⌒', scintilla: '✦', passo: '●' };
const colori = { foglia: '#99f2c6', stella: '#ffde8c', ponte: '#b5dbff', scintilla: '#fface0', passo: '#fcbe9a' };
const confini = [1010, 770, 625, 478, 328, 210, 0];
const art = 'assets/percorso-quinquennale-montagna.svg';
const archivio = 'ssas-ramo-personale';

function nodo(tag, testo) {
  const risultato = document.createElement(tag);
  if (testo != null) risultato.textContent = testo;
  return risultato;
}

function ramoVisivo(svg, ramo, indice) {
  const [, x, y] = gruppi[ramo.tappa - 1].posizione;
  const lato = indice % 2 ? -1 : 1;
  const fila = Math.floor(indice / 2);
  const fineX = x + lato * (105 + 32 * (fila % 4));
  const fineY = y + (fila % 2 ? 1 : -1) * (37 + Math.floor(fila / 2) * 16);
  const colore = colori[ramo.simbolo] || colori.foglia;
  const svgNodo = tag => document.createElementNS(svg.namespaceURI, tag);
  const linea = svgNodo('path');
  linea.setAttribute('d', `M${x} ${y} Q${x + lato * 50} ${y}, ${fineX} ${fineY}`);
  linea.setAttribute('stroke', colore);
  const segno = svgNodo('text');
  segno.setAttribute('x', fineX);
  segno.setAttribute('y', fineY);
  segno.setAttribute('fill', colore);
  segno.textContent = simboli[ramo.simbolo] || '❧';
  svg.append(linea, segno);
}

export function avviaMontagna() {
  const trova = selettore => document.querySelector(selettore);
  const lista = trova('[data-class-stages]');
  const login = trova('[data-class-login]');
  const azioni = trova('[data-class-actions]');
  const editor = trova('#ramo-personale');
  const form = trova('[data-branch-form]');
  const ritiro = trova('[data-branch-withdraw]');
  const ricaricaRamo = trova('[data-branch-reload]');
  const stato = trova('[data-class-status]');
  const statoRamo = trova('[data-branch-status]');
  const mappe = [...document.querySelectorAll('.road-map')];

  let dati;
  let versione = 0;
  let richiesta;
  let scrivendo = false;
  let autenticazione = false;
  let bloccato = false;
  let conflitto = false;
  let sessione = 0;
  let firmaGrafica;
  let ultimaCondivisione;

  const tappe = gruppi.map((gruppo, indice) => {
    const tappa = indice + 1;
    const li = nodo('li');
    li.id = `montagna-tappa-${tappa}`;
    li.className = `road-class-stage road-stage-${tappa}`;
    const titolo = nodo('h4', `${gruppo.anno} · ${gruppo.titolo}`);
    const descrizione = nodo('p', gruppo.base);
    const chips = nodo('ul');
    chips.className = 'road-class-chips';
    chips.setAttribute('aria-label', 'Competenze della tappa');
    for (const n of gruppo.comp) {
      const item = nodo('li');
      const link = nodo('a', `C${n}`);
      link.href = '#competenze';
      link.title = competenze[n - 1];
      item.append(link);
      chips.append(item);
    }
    const esempio = nodo('div');
    esempio.className = 'road-stage-contribution';
    esempio.hidden = true;
    const rami = nodo('div');
    rami.className = 'road-stage-branches';
    rami.hidden = true;
    const apri = nodo('a', 'Apri la scheda del gruppo');
    apri.className = 'road-stage-open';
    apri.href = `percorso_quinquennale_gruppo.html?tappa=${tappa}`;
    li.append(titolo, descrizione, chips, esempio, rami, apri);
    lista.append(li);

    const opzione = nodo('option', gruppo.anno);
    opzione.value = tappa;
    form.elements.tappa.append(opzione);
    return { li, esempio, rami };
  });

  function mostraCartellone(contenuto) {
    const contributi = contenuto?.gruppi || [];
    const rami = contenuto?.rami || [];
    const firma = JSON.stringify([Boolean(contenuto), contributi, rami]);
    if (firma === firmaGrafica) return;
    firmaGrafica = firma;

    const avanzamento = trova('[data-class-progress]');
    avanzamento.hidden = !contenuto;
    avanzamento.textContent = `${contributi.length} ${contributi.length === 1 ? 'tappa di gruppo' : 'tappe di gruppo'} su 6 · ${rami.length} ${rami.length === 1 ? 'ramo personale' : 'rami personali'}`;

    const esempiPerTappa = new Map(contributi.map(gruppo => [gruppo.tappa, gruppo]));
    const ramiPerTappa = gruppi.map((_, indice) => rami.filter(ramo => ramo.tappa === indice + 1));
    for (const [indice, tappa] of tappe.entries()) {
      const gruppo = esempiPerTappa.get(indice + 1);
      tappa.li.classList.toggle('road-stage-ready', Boolean(gruppo));
      tappa.esempio.hidden = !gruppo;
      tappa.esempio.replaceChildren();
      if (gruppo) {
        const scelte = [
          ...gruppo.conoscenze.map(id => gruppi[indice].conoscenze[Number(id.slice(1)) - 1]).filter(Boolean),
          ...gruppo.competenze.map(id => `${id} · ${competenze[Number(id.slice(1)) - 1]}`)
        ];
        tappa.esempio.append(nodo('strong', 'Il nostro esempio'), nodo('p', gruppo.sintesi));
        if (scelte.length) tappa.esempio.append(nodo('p', scelte.join(' · ')));
      }
      tappa.rami.hidden = !ramiPerTappa[indice].length;
      tappa.rami.replaceChildren();
      if (!tappa.rami.hidden) {
        const elementi = nodo('ul');
        for (const ramo of ramiPerTappa[indice]) {
          const voce = nodo('li');
          const segno = nodo('span', simboli[ramo.simbolo] || '❧');
          segno.style.color = colori[ramo.simbolo] || colori.foglia;
          if (ramo.testo) segno.setAttribute('aria-hidden', 'true');
          else segno.setAttribute('aria-label', ramo.simbolo || 'ramo personale');
          voce.append(segno);
          if (ramo.testo) voce.append(nodo('p', ramo.testo));
          elementi.append(voce);
        }
        tappa.rami.append(nodo('h5', 'I nostri rami'), elementi);
      }
    }

    for (const mappa of mappe) {
      mappa.classList.toggle('road-class-active', Boolean(contenuto));
      const fasce = mappa.querySelector('[data-map-contributions]');
      const grafica = mappa.querySelector('[data-map-branches]');
      fasce.replaceChildren();
      grafica.replaceChildren();
      for (const marcatore of mappa.querySelectorAll('[data-map-stage]')) {
        const n = Number(marcatore.dataset.mapStage);
        marcatore.classList.toggle('road-marker-ready', esempiPerTappa.has(n));
      }
      for (const { tappa } of contributi) {
        const fascia = nodo('img');
        fascia.alt = '';
        fascia.src = art;
        fascia.style.clipPath = `inset(${confini[tappa] / 10.1}% 0 ${100 - confini[tappa - 1] / 10.1}% 0)`;
        fasce.append(fascia);
      }
      for (const ramiTappa of ramiPerTappa) {
        for (const [indice, ramo] of ramiTappa.entries()) ramoVisivo(grafica, ramo, indice);
      }
    }
  }

  function campiRamo() {
    return {
      tappa: Number(form.elements.tappa.value),
      testo: form.elements.testo.value,
      simbolo: form.elements.simbolo.value
    };
  }

  function caricaRamo(ramo) {
    form.elements.tappa.value = ramo?.tappa || 1;
    form.elements.testo.value = ramo?.testo || '';
    form.elements.simbolo.value = ramo?.simbolo || '';
    versione = ramo?.versione || 0;
  }

  function mostraAccesso(attivo) {
    login.hidden = attivo;
    azioni.hidden = !attivo;
    editor.hidden = !attivo || !dati || bloccato;
    azioni.querySelector('a').hidden = editor.hidden;
    const classe = AreaAlunni.profiloSalvato()?.classe;
    trova('[data-class-name]').textContent = classe ? `Montagna della ${classe}` : 'Montagna della classe';
    trova('[data-class-refresh]').disabled = bloccato;
  }

  function chiudiAccesso(messaggio = '') {
    sessione++;
    dati = null;
    conflitto = false;
    bloccato = false;
    ultimaCondivisione = undefined;
    caricaRamo(null);
    ricaricaRamo.hidden = true;
    statoRamo.textContent = '';
    mostraAccesso(false);
    mostraCartellone(null);
    stato.textContent = messaggio;
  }

  function aggiorna() {
    if (!AreaAlunni.attiva() && !azioni.hidden) {
      chiudiAccesso('Sessione scaduta. Rientra con il tuo codice.');
      return;
    }
    if (richiesta || scrivendo || bloccato || !AreaAlunni.attiva()) return richiesta;
    const sessioneAttesa = sessione;
    richiesta = (async () => {
      try {
        const risposta = await AreaAlunni.laboratorioSsasMontagna();
        if (sessioneAttesa !== sessione || scrivendo) return;
        const primoAccesso = !dati;
        dati = risposta;
        mostraCartellone(dati);
        mostraAccesso(true);
        stato.textContent = '';
        const bozza = AreaAlunni.leggiBozza(archivio)?.data;
        const firmaRamo = JSON.stringify(dati.mio);
        if (!bozza) caricaRamo(dati.mio);
        else if (primoAccesso) caricaRamo(bozza);
        ritiro.hidden = !dati.mio?.tappa;
        if (firmaRamo !== ultimaCondivisione && (!bozza || primoAccesso)) {
          statoRamo.textContent = bozza ? 'Bozza ripresa in questo browser.'
            : dati.mio?.tappa ? 'Il tuo ramo è sulla montagna della classe.' : '';
        }
        ultimaCondivisione = firmaRamo;
      } catch (errore) {
        if (sessioneAttesa !== sessione) return;
        if (!AreaAlunni.attiva() || errore.hint === 'sessione') {
          chiudiAccesso('Sessione scaduta. Rientra con il tuo codice.');
        } else if (errore.hint === 'classe') {
          bloccato = true;
          mostraAccesso(true);
          stato.textContent = 'La montagna condivisa è riservata alle classi quinte.';
        } else {
          stato.textContent = 'Aggiornamento momentaneamente non disponibile. Riprova con «Aggiorna».';
        }
      } finally {
        richiesta = null;
      }
    })();
    return richiesta;
  }

  login.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (autenticazione) return;
    autenticazione = true;
    login.querySelector('button').disabled = true;
    stato.textContent = 'Verifica del codice…';
    try {
      const esito = await AreaAlunni.accedi(login.elements.classe.value.trim(), login.elements.codice.value.trim());
      login.elements.codice.value = '';
      if (esito === 'ok') {
        mostraAccesso(true);
        await aggiorna();
      } else {
        stato.textContent = esito === 'troppi_tentativi'
          ? 'Troppi tentativi. Riprova più tardi.' : 'Classe o codice non riconosciuti.';
      }
    } catch {
      stato.textContent = 'Connessione non disponibile. Riprova.';
    } finally {
      autenticazione = false;
      login.querySelector('button').disabled = false;
    }
  });

  trova('[data-class-refresh]').addEventListener('click', () => {
    stato.textContent = 'Aggiornamento…';
    void aggiorna();
  });
  trova('[data-class-logout]').addEventListener('click', async () => {
    if (scrivendo) return;
    if (AreaAlunni.leggiBozza(archivio) && !window.confirm('Vuoi uscire e lasciare la bozza non condivisa?')) return;
    chiudiAccesso();
    await AreaAlunni.esci();
  });

  form.addEventListener('input', () => {
    const conservata = AreaAlunni.salvaBozza(archivio, { ...campiRamo(), versione });
    if (!conflitto) statoRamo.textContent = conservata ? 'Bozza in questo browser.' : 'Bozza in questa pagina.';
  });

  function risolviConflitto() {
    AreaAlunni.scartaBozza(archivio);
    conflitto = false;
    ricaricaRamo.hidden = true;
    statoRamo.textContent = '';
    void aggiorna();
  }

  async function scriviRamo(ritira) {
    if (scrivendo || conflitto || !dati) return;
    const ramo = campiRamo();
    ramo.testo = ramo.testo.trim();
    if (!ritira && !ramo.testo && !ramo.simbolo) {
      statoRamo.textContent = 'Scrivi una frase o scegli un simbolo.';
      return;
    }
    scrivendo = true;
    const controlli = [...form.elements];
    for (const campo of controlli) campo.disabled = true;
    statoRamo.textContent = ritira ? 'Ritiro in corso…' : 'Condivisione in corso…';
    try {
      await richiesta;
      const esito = await AreaAlunni.laboratorioSsasCondividiRamo(
        ritira ? null : ramo.tappa, ritira ? null : ramo.testo, ritira ? null : ramo.simbolo, versione
      );
      if (esito.stato !== 'salvato') {
        conflitto = true;
        ricaricaRamo.hidden = false;
        statoRamo.textContent = 'Il ramo è cambiato in un’altra scheda. Ricaricalo prima di continuare.';
        return;
      }
      versione = esito.versione;
      AreaAlunni.scartaBozza(archivio);
      if (ritira) caricaRamo({ versione });
      statoRamo.textContent = ritira ? 'Ramo ritirato dalla montagna.' : 'Il tuo ramo è sulla montagna della classe.';
    } catch (errore) {
      if (!AreaAlunni.attiva() || errore.hint === 'sessione') chiudiAccesso('Sessione scaduta. Rientra con il tuo codice.');
      else statoRamo.textContent = 'Operazione non riuscita. Riprova.';
    } finally {
      for (const campo of controlli) campo.disabled = false;
      scrivendo = false;
      if (!conflitto) void aggiorna();
    }
  }

  form.addEventListener('submit', evento => {
    evento.preventDefault();
    void scriviRamo(false);
  });
  ritiro.addEventListener('click', () => void scriviRamo(true));
  ricaricaRamo.addEventListener('click', risolviConflitto);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void aggiorna();
  });
  window.setInterval(() => {
    if (!document.hidden) void aggiorna();
  }, 8000);

  document.querySelectorAll('a[href="#competenze"]').forEach(link => {
    link.addEventListener('click', () => { trova('#competenze').open = true; });
  });
  mostraCartellone(null);
  mostraAccesso(AreaAlunni.attiva());
  void aggiorna();
}
