// Feedback anonimi dei visitatori sulle pagine (02/01/2027), nell'Area docente.
// Si caricano all'apertura del riquadro e con «Aggiorna dati». Tutti i testi passano da textContent.
const get = id => document.getElementById(id);
const sezione = get('dashboard-feedback');
const elenco = get('docente-feedback-elenco');
const stato = get('docente-feedback-stato');
const conto = get('docente-feedback-nuovi');
const cruscotto = get('docente-dashboard-content');
const GIUDIZI = { si: 'Utile', in_parte: 'Utile in parte', no: 'Non utile' };
const MOTIVI = { non_chiaro: 'Non si capisce', troppo_lungo: 'Troppo lunga', non_funziona: 'Qualcosa non funziona', errore: 'C’è un errore' };
let titoli = null;

function nodo(tag, testo, classe) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (testo !== undefined) n.textContent = testo;
    return n;
}

function pulsante(testo, azione) {
    const b = nodo('button', testo, 'docente-button');
    b.type = 'button';
    b.addEventListener('click', async () => {
        b.disabled = true;
        try { await azione(); await carica(); }
        catch (e) { stato.textContent = window.MODocente.messaggioErrore(e); b.disabled = false; }
    });
    return b;
}

// Titoli delle attività da materiali.json; per le altre pagine basta il nome del file.
async function leggiTitoli() {
    if (titoli) return;
    titoli = new Map([['/index.html', 'Home'], ['/biennio.html', 'Primo e secondo anno'], ['/terzo.html', 'Terzo anno'],
        ['/quarto.html', 'Quarto anno'], ['/quinto.html', 'Quinto anno'], ['/area_alunni.html', 'I miei lavori'], ['/laboratorio.html', 'Laboratorio']]);
    try {
        const cerca = v => {
            if (Array.isArray(v)) v.forEach(cerca);
            else if (v && typeof v === 'object') {
                if (v.file && v.titolo) titoli.set('/' + String(v.file).split(/[?#]/)[0], v.titolo);
                Object.values(v).forEach(cerca);
            }
        };
        cerca(await (await fetch('materiali.json')).json());
    } catch { /* restano i nomi dei file */ }
}

function voce(v) {
    const li = nodo('li', undefined, v.visto ? '' : 'docente-feedback-nuovo');
    const giorno = new Date(v.giorno + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
    li.append(nodo('strong', `${GIUDIZI[v.giudizio]} · ${giorno}${v.visto ? '' : ' · nuovo'}`));
    if (v.motivi.length) li.append(nodo('p', v.motivi.map(m => MOTIVI[m] || m).join(' · ')));
    if (v.bene) li.append(nodo('p', `Va bene: ${v.bene}`));
    if (v.male) li.append(nodo('p', `Non va: ${v.male}`));
    if (v.bene || v.male) li.append(pulsante('Elimina', async () => {
        if (window.confirm('Eliminare per sempre questo commento?')) await window.MODocente.chiama('feedback_docente_elimina', { p_id: v.id });
    }));
    return li;
}

function riquadro(p, aperti) {
    const d = nodo('details', undefined, 'docente-disclosure');
    d.dataset.pagina = p.pagina;
    d.open = aperti.has(p.pagina);
    const s = nodo('summary');
    s.append(nodo('strong', titoli.get(p.pagina) || p.pagina.slice(1)),
        nodo('span', `Sì ${p.si} · In parte ${p.in_parte} · No ${p.no}${p.nuovi ? ` · ${p.nuovi} da vedere` : ''}`));
    const corpo = nodo('div', undefined, 'docente-feedback-corpo');
    const a = nodo('a', 'Apri la pagina');
    a.href = encodeURI(p.pagina.slice(1));
    corpo.append(a);
    if (p.nuovi) corpo.append(pulsante('Segna come visti', () => window.MODocente.chiama('feedback_docente_visto', { p_pagina: p.pagina })));
    // Chi ha solo toccato un giudizio è già nei conteggi: qui si leggono i pareri con qualcosa di scritto o scelto.
    const voci = p.voci.filter(v => v.bene || v.male || v.motivi.length);
    const ul = nodo('ul');
    ul.append(...voci.map(voce));
    corpo.append(voci.length ? ul : nodo('p', 'Nessun commento scritto.', 'docente-muted'));
    d.append(s, corpo);
    return d;
}

let inCorso = false;
async function carica() {
    if (inCorso || !window.MODocente?.attivo() || cruscotto.classList.contains('hidden')) return;
    inCorso = true;
    try {
        const [pagine] = await Promise.all([window.MODocente.chiama('feedback_docente_elenco'), leggiTitoli()]);
        const totale = pagine.reduce((t, p) => t + p.totale, 0);
        const nuovi = pagine.reduce((t, p) => t + p.nuovi, 0);
        const aperti = new Set([...elenco.querySelectorAll('details[open]')].map(d => d.dataset.pagina));
        conto.textContent = nuovi ? `${nuovi} da vedere` : '';
        stato.textContent = totale
            ? `${totale} ${totale === 1 ? 'parere' : 'pareri'} su ${pagine.length} ${pagine.length === 1 ? 'pagina' : 'pagine'}. In alto quelle con più giudizi negativi.`
            : 'Nessun parere ricevuto.';
        elenco.replaceChildren(...pagine.map(p => riquadro(p, aperti)));
    } catch {
        stato.textContent = 'Non riesco a leggere i feedback: riprova con «Aggiorna dati».';
    } finally {
        inCorso = false;
    }
}

new MutationObserver(carica).observe(cruscotto, { attributes: true, attributeFilter: ['class'] });
get('refresh-dashboard')?.addEventListener('click', () => setTimeout(carica, 300));
sezione.addEventListener('toggle', () => { if (sezione.open) carica(); });
carica();
