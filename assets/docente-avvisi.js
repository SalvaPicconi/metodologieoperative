const get = id => document.getElementById(id);
const form = get('docente-avviso-form');
const alunno = get('docente-avviso-alunno');
const attivita = get('docente-avviso-attivita');
const testo = get('docente-avviso-testo');
const invia = get('docente-avviso-invia');
const elenco = get('docente-avvisi-elenco');
const stato = get('docente-avvisi-status');
let contesto;
let selezionato = null;

function elemento(tag, testo) {
    const node = document.createElement(tag);
    node.textContent = testo;
    return node;
}

function opzioni(select, indicazione, valori) {
    const voci = Array.from(valori, ([valore, etichetta]) => new Option(etichetta, valore));
    select.replaceChildren(new Option(indicazione, ''), ...voci);
}

function compila(avviso) {
    selezionato = avviso || null;
    testo.value = avviso?.testo || '';
    invia.textContent = avviso ? 'Aggiorna avviso' : 'Pubblica avviso';
}

function selezionaAvviso() {
    compila(contesto?.dati?.avvisi.find(a => a.iscrizione === alunno.value && a.page_path === attivita.value));
}

function disegna(dati, coppia) {
    const nomi = new Map(dati.alunni.map(a => [a.id, a.codice]));
    const titoli = new Map(dati.attivita.map(a => [a.page_path, a.titolo]));
    opzioni(alunno, 'Scegli un alunno', nomi);
    opzioni(attivita, 'Scegli un’attività', titoli);
    elenco.replaceChildren(...dati.avvisi.map(avviso => {
        const li = elemento('li', '');
        const intestazione = elemento('strong', `${nomi.get(avviso.iscrizione)} · ${titoli.get(avviso.page_path)}`);
        const contenuto = elemento('p', avviso.testo);
        const bottone = elemento('button', 'Modifica');
        bottone.type = 'button';
        bottone.className = 'docente-button';
        bottone.setAttribute('aria-label', `Modifica avviso per ${intestazione.textContent}`);
        bottone.addEventListener('click', () => {
            alunno.value = avviso.iscrizione;
            attivita.value = avviso.page_path;
            compila(avviso);
            testo.focus();
        });
        li.append(intestazione, contenuto, bottone);
        return li;
    }));
    form.hidden = !dati.alunni.length;
    if (coppia) {
        alunno.value = coppia.iscrizione;
        attivita.value = coppia.pagina;
    }
    compila(coppia && dati.avvisi.find(a => a.lavoro === coppia.lavoro));
}

async function carica(corrente, conferma, coppia) {
    try {
        const dati = await window.MODocente.chiama('docente_avvisi_elenco', { p_classe: corrente.classe });
        if (contesto !== corrente) return;
        if (Number(corrente.anno) !== dati.anno) {
            stato.textContent = 'Gli avvisi si gestiscono nell’anno scolastico in corso.';
            return;
        }
        corrente.dati = dati;
        disegna(dati, coppia);
        stato.textContent = conferma || (dati.avvisi.length ? '' : 'Nessun avviso pubblicato per questa classe.');
    } catch {
        if (contesto === corrente) {
            stato.textContent = conferma ? 'Avviso pubblicato. Riapri il pannello per aggiornare l’elenco.'
                : 'Impossibile caricare gli avvisi. Riapri il pannello e riprova.';
        }
    }
}

window.addEventListener('mo:docente-avvisi', event => {
    const { classCode, schoolYear } = event.detail;
    if (!get('dashboard-avvisi').hidden && contesto?.classe === classCode
        && contesto.anno === schoolYear && contesto.dati && form.contains(document.activeElement)) return;
    contesto = { classe: classCode, anno: schoolYear };
    form.reset();
    form.hidden = true;
    elenco.replaceChildren();
    stato.textContent = 'Carico gli avvisi…';
    carica(contesto);
});

alunno.addEventListener('change', selezionaAvviso);
attivita.addEventListener('change', selezionaAvviso);
form.addEventListener('submit', async event => {
    event.preventDefault();
    const corrente = contesto;
    const messaggio = testo.value.trim();
    if (!messaggio || !corrente?.dati) {
        stato.textContent = 'Scrivi il testo dell’avviso.';
        testo.focus();
        return;
    }
    const coppia = { iscrizione: alunno.value, pagina: attivita.value };
    const campi = [...form.elements];
    campi.forEach(campo => { campo.disabled = true; });
    stato.textContent = 'Pubblico l’avviso…';
    try {
        coppia.lavoro = await window.MODocente.chiama('docente_avviso_salva', {
            p_classe: corrente.classe, p_iscrizione: coppia.iscrizione, p_pagina: coppia.pagina,
            p_lavoro: selezionato?.lavoro || null, p_testo: messaggio, p_precedente: selezionato?.testo || null
        });
        if (contesto === corrente) await carica(corrente, 'Avviso pubblicato in «I miei lavori».', coppia);
    } catch (errore) {
        if (contesto === corrente) stato.textContent = errore.message || 'Impossibile pubblicare l’avviso.';
    } finally {
        campi.forEach(campo => { campo.disabled = false; });
    }
});
