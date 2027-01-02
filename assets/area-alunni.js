/*
 * Pagina «I miei lavori»: ingresso con il codice personale, ultimo lavoro da riprendere, archivio per
 * anno scolastico. Identità e permessi stanno nel database (funzioni alunni_*): qui si mostra solo ciò
 * che il server restituisce per la sessione della scheda. Tutto il testo entra nel DOM come testo.
 */
import { AreaAlunni } from './alunni-sessione.js?v=20270102consegna';


const $ = id => document.getElementById(id);
const formatoData = new Intl.DateTimeFormat('it-IT', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome'
});

// Le poche parole del curricolo: una riga e una domanda per ricordare, nessuna risposta da scrivere.
// Proposte da validare con il docente (vedi AREA_ALUNNI.md).
const PAROLE = {
    1: { parole: 'Persona · Bisogno · Relazione d’aiuto', domanda: 'Quale bisogno riconosci nella situazione che stai per riprendere?' },
    2: { parole: 'Persona · Bisogno · Relazione d’aiuto', domanda: 'Quale bisogno riconosci nella situazione che stai per riprendere?' },
    3: { parole: 'Bisogno · Servizio · Équipe', domanda: 'Quale bisogno hai riconosciuto nel caso? Chi può intervenire?' },
    4: { parole: 'Barriere · Partecipazione · Progetto di vita', domanda: 'Quale barriera limita la partecipazione della persona?' },
    5: { parole: 'Autonomia · Ambiente di vita · Sostegno', domanda: 'Che cosa serve alla persona per restare autonoma nel suo ambiente di vita?' }
};
const PAROLE_WELFARE = { parole: 'Bisogno · Risposta · Welfare', domanda: 'A quale bisogno risponde il servizio che stai studiando?' };
const PAGINA_ANNO = { 1: 'biennio.html', 2: 'biennio.html', 3: 'terzo.html', 4: 'quarto.html', 5: 'quinto.html' };

// Competenze in uscita (D.M. 92/2018), con un nome breve per gli studenti.
const COMPETENZE = {
    C1: 'Progetti e reti dei servizi', C2: 'Lavoro in équipe', C3: 'Comunicazione con persone e gruppi',
    C4: 'Cura dei bisogni di base', C5: 'Presa in carico socio-assistenziale', C6: 'Ambiente di vita e sicurezza',
    C7: 'Informazione e orientamento ai servizi', C8: 'Attività educative e di animazione',
    C9: 'Sostegno e tutela della persona fragile', C10: 'Dati e documentazione professionale'
};
const TINTE_COMPETENZE = { C1: 0, C2: 2, C3: 4, C4: 1, C5: 3, C6: 0, C7: 2, C8: 3, C9: 1, C10: 4 };
const ANNI = { 1: 'Primo anno', 2: 'Secondo anno', 3: 'Terzo anno', 4: 'Quarto anno', 5: 'Quinto anno' };
let curricolo = new Map();

let titoli = new Map();
let corrette = new Set();
let caricamenti = 0;
let firmaElenco = '';
let aggiornamentoInCorso = false;

const STATI_LAVORO = {
    in_corso: 'Da completare',
    da_verificare: 'Lavoro salvato',
    da_correggere: 'Completato · in attesa di correzione',
    bozza: 'Completato · in attesa di correzione',
    pubblicata: 'Corretto'
};

function annoLabel(anno) {
    return Number.isInteger(anno) ? `${anno}/${String((anno + 1) % 100).padStart(2, '0')}` : 'anno non indicato';
}

function formatData(valore) {
    const t = Date.parse(valore);
    return Number.isFinite(t) ? formatoData.format(new Date(t)) : 'data non disponibile';
}

function titolo(path) {
    if (path === '/attivita-welfare-activity-01') return 'Il welfare: dai bisogni alle risposte';
    if (titoli.has(path)) return titoli.get(path);
    const nome = String(path || '').split('/').pop().replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
    return nome ? nome.charAt(0).toUpperCase() + nome.slice(1) : 'Attività';
}

// Stessa regola dell'Area docente: percentuale solo se la pagina la registra davvero.
function statoLavoro(lavoro) {
    const meta = lavoro.meta || {};
    if (meta.origine === 'avviso_docente' && lavoro.compilati === 0) return 'Da iniziare';
    if (meta.daConsegnare === true) return 'Completato · da consegnare';
    if (meta.consegnato === true) return 'Consegnato · in attesa del voto';
    if (STATI_LAVORO[meta.statoLavoro]) return STATI_LAVORO[meta.statoLavoro];
    if (meta.statoLavoro === 'senza_valutazione') return 'Lavoro salvato';
    const p = meta.percentuale;
    if (Number.isFinite(p) && p >= 0 && p <= 100) return `${Math.round(p)}% completato`;
    const f = meta.campiCompilati;
    const t = meta.totale;
    if (Number.isInteger(f) && Number.isInteger(t) && t > 0 && f >= 0 && f <= t) {
        return f === t ? 'Completato' : `${Math.min(99, Math.round(100 * f / t))}% completato`;
    }
    return 'Lavoro salvato';
}

function prontoOCorretto(lavoro) {
    return ['da_correggere', 'bozza', 'pubblicata'].includes(lavoro.meta?.statoLavoro);
}

// Si apre solo un indirizzo vero del sito; gli identificativi interni restano consultabili dal docente.
function hrefPagina(path) {
    if (path === '/attivita-welfare-activity-01') return 'welfare-activity.html';      // salva con il suo page-id
    return /^\/(?!\/)[A-Za-z0-9_./%-]+\.html$/.test(path || '') ? path.slice(1) : null;
}

async function caricaCurricolo() {
    try {
        const dati = await (await fetch('materiali-curricolo.json', { cache: 'no-cache' })).json();
        curricolo = new Map(Object.entries(dati.materiali || {}).map(([file, voci]) => ['/' + file, voci]));
    } catch { curricolo = new Map(); }
}

function percento(lavoro) {
    const meta = lavoro.meta || {};
    if (Number.isFinite(meta.percentuale) && meta.percentuale >= 0 && meta.percentuale <= 100) return Math.round(meta.percentuale);
    const f = meta.campiCompilati, t = meta.totale;
    if (Number.isInteger(f) && Number.isInteger(t) && t > 0 && f >= 0 && f <= t) return f === t ? 100 : Math.min(99, Math.round(100 * f / t));
    return null;
}

function anello(valore, etichetta, dimensione = 56) {
    const ns = 'http://www.w3.org/2000/svg';
    const r = 18, c = 2 * Math.PI * r;
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 44 44');
    svg.setAttribute('width', dimensione);
    svg.setAttribute('height', dimensione);
    svg.setAttribute('class', 'aa-anello');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', etichetta);
    const fondo = document.createElementNS(ns, 'circle');
    const arco = document.createElementNS(ns, 'circle');
    for (const el of [fondo, arco]) { el.setAttribute('cx', 22); el.setAttribute('cy', 22); el.setAttribute('r', r); }
    fondo.setAttribute('class', 't');
    arco.setAttribute('class', 'v');
    arco.style.strokeDasharray = c;
    arco.style.strokeDashoffset = c;
    requestAnimationFrame(() => requestAnimationFrame(() => {
        arco.style.strokeDashoffset = c * (1 - Math.max(0, Math.min(100, valore)) / 100);
    }));
    const testo = document.createElementNS(ns, 'text');
    testo.setAttribute('x', 22); testo.setAttribute('y', 26.5); testo.setAttribute('text-anchor', 'middle');
    testo.textContent = `${Math.round(valore)}%`;
    svg.append(fondo, arco, testo);
    return svg;
}

function barra(valore, etichetta) {
    const b = document.createElement('div');
    b.className = 'aa-barra';
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', etichetta);
    const r = document.createElement('span');
    r.style.width = `${Math.max(4, Math.min(100, valore))}%`;
    b.append(r);
    return b;
}

// Simboli stilizzati per le competenze (tratto semplice, nessuna misura).
const ICONE = {
    C1: '<path d="M6 18a3 3 0 1 0 0-.01M18 6a3 3 0 1 0 0-.01M18 18a3 3 0 1 0 0-.01M8.5 16.5l7-9M9 18h6"/>',
    C2: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M3 20c0-3 2.5-5 5-5s5 2 5 5M11 20c0-3 2.5-5 5-5s5 2 5 5"/>',
    C3: '<path d="M4 5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-4-3h-3"/>',
    C4: '<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20z"/>',
    C5: '<path d="M4 14c2-1 4-1 6 0l3 1.5a1.5 1.5 0 0 1-1 2.8L9 17.5M4 14v6M10 18l5 1.5 5-3"/><circle cx="15" cy="7" r="3"/>',
    C6: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    C7: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    C8: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5S14 15 15.5 15H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
    C9: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9.5 12l2 2 3.5-4"/>',
    C10: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>'
};

function simbolo(codice) {
    const span = document.createElement('span');
    span.className = 'aa-comp-simbolo';
    span.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE[codice] || ''}</svg>`;
    return span;
}

function competenzeDelLavoro(lavoro, annoCorso) {
    const voci = (curricolo.get(lavoro.page_path) || []).filter(v => COMPETENZE[v.competenza]);
    const anno = ANNI[annoCorso];
    const vociAnno = voci.filter(v => v.anno === anno);
    // Un materiale usato in un’altra classe conserva l’aggancio se il curricolo lo associa a un solo anno.
    const annoUnico = new Set(voci.map(v => v.anno)).size === 1;
    const pertinenti = vociAnno.length || !annoUnico ? vociAnno : voci;
    const perCompetenza = new Map();
    for (const voce of pertinenti) {
        if (!perCompetenza.has(voce.competenza)) perCompetenza.set(voce.competenza, new Set());
        const abilita = perCompetenza.get(voce.competenza);
        for (const descrizione of voce.abilita || []) abilita.add(descrizione);
    }
    if (!perCompetenza.size) return null;

    const dettaglio = elemento('details', null, 'aa-lavoro-competenze');
    const sintesi = elemento('summary');
    sintesi.append(elemento('span', 'Competenze dell’attività', 'aa-lavoro-competenze-label'));
    const etichette = elemento('span', null, 'aa-lavoro-competenze-etichette');
    const abilita = elemento('ul');
    for (const [codice, descrizioni] of perCompetenza) {
        etichette.append(elemento('span', COMPETENZE[codice], `aa-lavoro-competenza aa-tinta-${TINTE_COMPETENZE[codice]}`));
        for (const descrizione of descrizioni) abilita.append(elemento('li', descrizione));
    }
    sintesi.append(etichette);
    if (!abilita.childElementCount) return etichette;
    dettaglio.append(sintesi, abilita);
    return dettaglio;
}

// Competenze dell'anno: solo i nomi e che cosa si impara, nessuna misura.
function disegnaCompetenze(profilo) {
    const anno = profilo && ANNI[profilo.anno_corso];
    if (!anno || !curricolo.size) return;
    const perComp = new Map();
    for (const voci of curricolo.values()) {
        for (const v of voci) {
            if (v.anno === anno && v.competenza && COMPETENZE[v.competenza] && !perComp.has(v.competenza)) {
                perComp.set(v.competenza, v.competenzaIntermedia);
            }
        }
    }
    if (!perComp.size) return;
    const griglia = $('aa-comp-griglia');
    griglia.replaceChildren();
    const ordinate = [...perComp.entries()].sort((a, b) => Number(a[0].slice(1)) - Number(b[0].slice(1)));
    ordinate.forEach(([codice, intermedia]) => {
        const card = document.createElement('details');
        card.className = `aa-comp aa-tinta-${TINTE_COMPETENZE[codice]}`;
        const sum = document.createElement('summary');
        const nome = document.createElement('span'); nome.className = 'aa-comp-nome'; nome.textContent = COMPETENZE[codice];
        sum.append(simbolo(codice), nome);
        const testo = document.createElement('p');
        testo.textContent = intermedia;
        card.append(sum, testo);
        griglia.append(card);
    });
    mostra('aa-competenze', true);
}

async function caricaTitoli() {
    try {
        const res = await fetch('materiali.json', { cache: 'no-cache' });
        const dati = await res.json();
        const mappa = new Map();
        for (const [chiave, valore] of Object.entries(dati)) {
            if (!Array.isArray(valore)) continue;
            for (const m of valore) {
                if (m && m.file && m.titolo && !mappa.has('/' + m.file)) {
                    mappa.set('/' + m.file, chiave === 'archivio' ? `${m.titolo} (versione precedente)` : m.titolo);
                }
            }
        }
        titoli = mappa;
    } catch { }
}

// ── Compiti per le vacanze (assets/compiti-vacanze.json, decisione del docente del 23/12/2026) ──
// La card elenca tutti i compiti della classe, con lo stato del lavoro dell'alunno su ciascuno.
let compitiVacanze = null;

async function caricaCompiti() {
    try {
        const res = await fetch('assets/compiti-vacanze.json', { cache: 'no-cache' });
        compitiVacanze = res.ok ? await res.json() : null;
    } catch { compitiVacanze = null; }
}

function compitiDellaClasse(profilo) {
    const c = compitiVacanze;
    if (!c || c.attivo !== true || !profilo || !profilo.classe || profilo.anno_corrente !== c.anno) return null;
    let voci = c.classi?.[String(profilo.classe).replace(/\s/g, '').toLowerCase()];
    if (typeof voci === 'string') voci = c.classi[voci];
    return Array.isArray(voci) && voci.length ? voci : null;
}

const formatoScadenza = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' });

function svolto(lavoro) {
    if (!lavoro) return false;
    if (prontoOCorretto(lavoro)) return true;
    const p = percento(lavoro);
    return p !== null && p >= 85;
}

// Consegna (decisione del docente, 02/01/2027): il voto arriva solo dopo che l'alunno ha premuto «Consegna».
function bottoneConsegna(lavoro, conNome = false) {
    const nome = titolo(lavoro.page_path);
    const b = elemento('button', conNome ? `Consegna · ${nome}` : 'Consegna', 'aa-azione aa-consegna');
    b.type = 'button';
    b.setAttribute('aria-label', `Consegna: ${nome}`);
    b.addEventListener('click', async () => {
        if (!window.confirm(`Vuoi consegnare «${nome}»?\n\nRileggi le risposte prima di confermare: dopo la consegna il professore può dare il voto.`)) return;
        b.disabled = true;
        b.textContent = 'Consegno…';
        let esito = `Hai consegnato «${nome}». Troverai qui il voto quando sarà pronto.`;
        try {
            await AreaAlunni.consegna(lavoro.id);
        } catch (errore) {
            esito = errore.hint === 'incompleto' ? `«${nome}» non si può consegnare: completa prima le risposte che mancano.`
                : errore.hint === 'sessione' ? '' : 'La consegna non è riuscita. Controlla la connessione e riprova.';
        }
        firmaElenco = '';
        await caricaArea(true);
        if ($('aa-area').hidden) return;
        messaggio(esito);
        $('aa-stato').scrollIntoView({ block: 'center' });
    });
    return b;
}

function disegnaConsegne(lavori) {
    const pronti = lavori.filter(l => l.meta?.daConsegnare === true);
    if (!pronti.length) return;
    $('aa-consegne-titolo').textContent = pronti.length === 1 ? 'Hai 1 attività completata da consegnare' : `Hai ${pronti.length} attività completate da consegnare`;
    $('aa-consegne-elenco').replaceChildren(...pronti.map(l => {
        const li = elemento('li', null);
        li.append(elemento('span', titolo(l.page_path), 'aa-lavoro-nome'), bottoneConsegna(l));
        return li;
    }));
    mostra('aa-consegne', true);
}

function disegnaCompiti(profilo, lavori) {
    const voci = compitiDellaClasse(profilo);
    if (!voci) return;
    const c = compitiVacanze;
    const t = Date.parse(`${c.scadenza}T12:00:00`);
    let scadenza = '';
    if (Number.isFinite(t)) {
        const giorni = Math.ceil((t - Date.now()) / 86400000);
        const mancano = giorni > 1 ? ` · mancano ${giorni} giorni` : giorni === 1 ? ' · manca 1 giorno' : giorni === 0 ? ' · è oggi!' : '';
        scadenza = `Entro ${formatoScadenza.format(new Date(t))}${mancano}`;
    }
    $('aa-compiti-scadenza').textContent = scadenza;
    $('aa-compiti-titolo').textContent = c.titolo || 'Compiti per le vacanze';
    $('aa-compiti-intro').textContent = c.introduzione || '';
    const elenco = $('aa-compiti-elenco');
    let fatti = 0;
    for (const v of voci) {
        // Tutte le versioni dell'attività: la principale e le alternative (per esempio la semplificata).
        const versioni = [v, ...(Array.isArray(v.alternative) ? v.alternative : [])];
        const percorsi = versioni.map(x => x.salvaCome || x.pagina);
        const suoi = lavori.filter(l => l.school_year === profilo.anno_corrente && percorsi.includes(l.page_path));
        const lavoro = suoi.find(svolto) || suoi[0] || null;
        const fatto = svolto(lavoro);
        if (fatto) fatti++;
        const li = elemento('li', null, fatto ? 'aa-compito aa-compito-fatto' : 'aa-compito');
        const testo = document.createElement('div');
        const nome = elemento('p', v.titolo, 'aa-lavoro-nome');
        const spiega = elemento('p', v.spiega || '', 'aa-compito-spiega');
        const stato = elemento('p', fatto ? `✔ ${statoLavoro(lavoro)}` : lavoro ? statoLavoro(lavoro) : 'Da iniziare',
            `aa-compito-stato ${fatto ? 'aa-compito-stato-fatto' : lavoro ? 'aa-compito-stato-corso' : ''}`);
        testo.append(nome, spiega);
        if (v.avviso) testo.append(elemento('p', v.avviso, 'aa-compito-avviso'));      // facoltativo, da compiti-vacanze.json
        testo.append(stato);
        const numero = elemento('span', fatto ? '✔' : String(elenco.children.length + 1), 'aa-compito-numero');
        numero.setAttribute('aria-hidden', 'true');
        const azioni = document.createElement('div');
        azioni.className = versioni.length > 1 ? 'aa-compito-azioni aa-compito-versioni' : 'aa-compito-azioni';
        for (const x of versioni) {
            const href = hrefPagina(x.pagina);
            if (!href) continue;
            const percorso = x.salvaCome || x.pagina;
            const suo = suoi.find(l => l.page_path === percorso) || null;
            const a = document.createElement('a');
            a.href = href;
            // In evidenza la versione su cui l'alunno sta già lavorando, altrimenti la principale.
            const principale = lavoro ? percorso === lavoro.page_path : x === v;
            a.className = principale ? 'aa-azione' : 'aa-azione aa-azione-lettura';
            const azione = svolto(suo) ? 'Apri il lavoro' : suo ? 'Continua' : 'Inizia';
            const versione = versioni.length > 1 ? (x === v ? 'versione completa' : x.titolo) : '';
            a.textContent = versione ? `${azione} · ${versione}` : azione;
            a.setAttribute('aria-label', `${a.textContent}: ${v.titolo}`);
            // Come nell'archivio: su una pagina non collegata all'area il lavoro si apre con il flusso di sempre.
            if (!suo || suo.modificabile) a.addEventListener('click', () => AreaAlunni.preparaApertura(suo ? suo.id : null, percorso));
            azioni.append(a);
        }
        const pronti = suoi.filter(l => l.meta?.daConsegnare === true);
        for (const l of pronti) azioni.append(bottoneConsegna(l, pronti.length > 1));
        li.append(numero, testo, azioni);
        elenco.append(li);
    }
    $('aa-compiti-conto').textContent = `Hai completato ${fatti} ${fatti === 1 ? 'compito' : 'compiti'} su ${voci.length}`;
    const quota = Math.round(100 * fatti / voci.length);
    $('aa-compiti-anello').replaceChildren(anello(quota, `${fatti} compiti completati su ${voci.length}`, 64));
    $('aa-compiti-incoraggia').textContent = fatti === voci.length && lavori.some(l => l.meta?.daConsegnare === true) ? 'Hai completato tutto: ora premi «Consegna» sulle attività finite.'
        : fatti === voci.length ? 'Tutto fatto: complimenti! Controlla le correzioni quando arrivano.'
        : fatti === 0 ? 'Comincia dal primo compito: un passo alla volta.'
        : quota >= 50 ? 'Sei oltre la metà: continua così!' : 'Buon inizio: vai avanti con il prossimo compito.';
    const metodo = $('aa-compiti-metodo');
    for (const passo of (Array.isArray(c.metodo) ? c.metodo : [])) metodo.append(elemento('li', passo));
    mostra('aa-compiti', true);
    sorpresaCompiti(profilo, voci, lavori);
}

// Giochino del primo ingresso (richiesta del docente, 23/12/2026): un anagramma con una parola chiave
// dell'anno; risolto, gli auguri e poi il piano delle vacanze. Una volta sola per alunno, si può saltare: chi lo ha
// già visto è ricordato nel browser e nel database (alunni_gioco_visto), quindi anche su un altro dispositivo.
// Una parola per anno, dal nucleo della programmazione (programmi-src/moduli-*.json).
const ANAGRAMMI = {
    1: { parola: 'OPERATORE', indizio: 'La figura professionale che studi in questo indirizzo: aiuta le persone nei servizi sociali e sanitari.' },
    2: { parola: 'WELFARE', indizio: 'L’insieme di servizi e aiuti con cui lo Stato risponde ai bisogni dei cittadini.' },
    3: { parola: 'SERVIZI', indizio: 'Le strutture che rispondono ai bisogni delle persone: il consultorio, il SerD, l’assistenza domiciliare.' },
    4: { parola: 'PROGETTO', indizio: 'Ciò che l’operatore costruisce insieme alla persona con disabilità: si dice «… di vita».' },
    5: { parola: 'ANZIANI', indizio: 'Le persone al centro di quest’anno: assistenza, qualità della vita e invecchiamento attivo.' }
};

function mescola(lettere) {
    const a = [...lettere];
    for (let k = 0; k < 20; k++) {
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        if (a.join('') !== lettere.join('')) break;
    }
    return a;
}

// I compiti sono stati assegnati il 23/12/2026: chi ci ha già lavorato da allora è passato dal benvenuto.
const COMPITI_ASSEGNATI = Date.parse('2026-12-23T00:00:00+01:00');
let sorpresaInControllo = false;

async function sorpresaCompiti(profilo, voci, lavori) {
    const chiave = `mo:compiti-vacanze-visti:${compitiVacanze.anno}:${String(profilo.classe).toLowerCase()}:${String(profilo.pseudonimo).toLowerCase()}`;
    const chiaveDb = `compiti-vacanze-${compitiVacanze.anno}`;
    const ricorda = () => { try { window.localStorage.setItem(chiave, new Date().toISOString()); } catch { } };
    // Se il database non risponde resta il ricordo del browser.
    const nelDatabase = segna => AreaAlunni.giocoVisto(chiaveDb, segna).catch(() => false);
    if (sorpresaInControllo || document.getElementById('aa-sorpresa')) return;
    let visto = false;
    try { visto = Boolean(window.localStorage.getItem(chiave)); } catch { }
    const percorsi = voci.flatMap(v => [v, ...(v.alternative || [])]).map(x => x.salvaCome || x.pagina);
    const giaAlLavoro = lavori.some(l => l.school_year === profilo.anno_corrente && percorsi.includes(l.page_path)
        && Date.parse(l.updated_at) >= COMPITI_ASSEGNATI);
    if (visto || giaAlLavoro) { ricorda(); nelDatabase(true); return; }
    sorpresaInControllo = true;
    // Si segna già alla comparsa: chi chiude la pagina a metà non lo ritrova.
    const giaVisto = await nelDatabase(true);
    sorpresaInControllo = false;
    if (!AreaAlunni.attiva() || $('aa-compiti').hidden) return;
    ricorda();
    if (giaVisto) return;
    const gioco = ANAGRAMMI[Number(profilo.anno_corso)];
    if (!gioco) return;
    const fermo = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const parola = [...gioco.parola];

    const dialogo = document.createElement('dialog');
    dialogo.id = 'aa-sorpresa';
    dialogo.className = 'aa-sorpresa';
    dialogo.setAttribute('aria-labelledby', 'aa-sorpresa-titolo');
    const salta = elemento('button', 'Salta', 'aa-sorpresa-salta');
    salta.type = 'button';
    const occhiello = elemento('p', '❄ Gioco di benvenuto', 'aa-sorpresa-occhiello');
    const titolo = elemento('h2', 'Ricomponi la parola segreta');
    titolo.id = 'aa-sorpresa-titolo';
    const indizio = elemento('p', `Indizio: ${gioco.indizio}`, 'aa-sorpresa-indizio');
    const caselle = elemento('div', null, 'aa-sorpresa-caselle');
    caselle.setAttribute('aria-hidden', 'true');
    const slot = parola.map(() => { const s = elemento('span', ''); caselle.append(s); return s; });
    const stato = elemento('p', 'Tocca le lettere nell’ordine giusto.', 'aa-sorpresa-guida');
    stato.setAttribute('aria-live', 'polite');
    const tastiera = elemento('div', null, 'aa-sorpresa-lettere');
    const finale = document.createElement('div');
    finale.className = 'aa-sorpresa-finale';
    finale.hidden = true;
    finale.append(
        elemento('p', '🎉 Bravo, ce l’hai fatta!', 'aa-sorpresa-bravo'),
        elemento('p', 'Buone feste! Riposati, divertiti e passa del tempo con chi ti vuole bene.', 'aa-sorpresa-testo'),
        elemento('p', `Per tenere allenata la mente ti aspettano ${voci.length} attività di Metodologie Operative, da fare con calma, una alla volta, entro il 7 gennaio.`, 'aa-sorpresa-testo'));
    const vai = elemento('button', 'Vedi il mio piano per le vacanze', 'aa-sorpresa-vai');
    vai.type = 'button';
    finale.append(vai);
    const coriandoli = elemento('div', null, 'aa-sorpresa-coriandoli');
    coriandoli.setAttribute('aria-hidden', 'true');
    dialogo.append(salta, occhiello, titolo, indizio, caselle, stato, tastiera, finale, coriandoli);
    document.body.append(dialogo);

    let pos = 0;
    let errori = 0;
    const tasti = mescola(parola).map(lettera => {
        const b = elemento('button', lettera, 'aa-sorpresa-lettera');
        b.type = 'button';
        b.setAttribute('aria-label', `Lettera ${lettera}`);
        b.addEventListener('click', () => {
            if (lettera !== parola[pos]) {
                errori++;
                b.classList.remove('aa-scuoti'); void b.offsetWidth; b.classList.add('aa-scuoti');
                stato.textContent = errori >= 3 ? `Aiutino: la prossima lettera è «${parola[pos]}».` : 'Non è questa: prova un’altra lettera.';
                return;
            }
            b.disabled = true;
            b.classList.add('aa-usata');
            slot[pos].textContent = lettera;
            slot[pos].classList.add('aa-piena');
            pos++;
            errori = 0;
            stato.textContent = pos < parola.length ? `Giusto! ${parola.length - pos} ${parola.length - pos === 1 ? 'lettera' : 'lettere'} ancora.` : `La parola è ${gioco.parola}!`;
            if (pos === parola.length) vittoria();
        });
        tastiera.append(b);
        return b;
    });

    function vittoria() {
        caselle.classList.add('aa-vinto');
        tastiera.hidden = true;
        indizio.hidden = true;
        const colori = ['#ec166c', '#ffd25e', '#8fe3c4', '#7b5cff', '#3b6a96', '#ff86b4'];
        if (!fermo) for (let i = 0; i < 70; i++) {
            const c = document.createElement('i');
            c.style.left = `${Math.random() * 100}%`;
            c.style.background = colori[i % colori.length];
            c.style.animationDelay = `${Math.random() * .4}s`;
            c.style.setProperty('--deriva', `${(Math.random() - .5) * 180}px`);
            coriandoli.append(c);
        }
        setTimeout(() => { finale.hidden = false; vai.focus(); }, fermo ? 0 : 500);
    }

    const chiudi = () => {
        dialogo.close();
        dialogo.remove();
        $('aa-compiti').scrollIntoView({ behavior: fermo ? 'auto' : 'smooth', block: 'start' });
        $('aa-compiti-titolo').setAttribute('tabindex', '-1');
        $('aa-compiti-titolo').focus({ preventScroll: true });
    };
    vai.addEventListener('click', chiudi);
    salta.addEventListener('click', chiudi);
    dialogo.addEventListener('cancel', evento => { evento.preventDefault(); chiudi(); });
    dialogo.showModal();
    tasti[0].focus();
}

function mostra(id, visibile) { $(id).hidden = !visibile; }

function messaggio(testo) {
    const el = $('aa-stato');
    el.textContent = testo || '';
    el.hidden = !testo;
}

function svuotaArea() {
    $('aa-anni').replaceChildren();
    $('aa-riprendi-nome').textContent = '';
    $('aa-riprendi-data').textContent = '';
    $('aa-parole').textContent = '';
    $('aa-classe').textContent = '';
    $('aa-saluto').textContent = 'I miei lavori';
    $('aa-compiti-elenco').replaceChildren();
    $('aa-compiti-metodo').replaceChildren();
    $('aa-compiti-anello').replaceChildren();
    for (const id of ['aa-consegne', 'aa-compiti', 'aa-animazione', 'aa-lezione-anzianita', 'aa-riprendi', 'aa-vuoto', 'aa-archivio', 'aa-competenze']) mostra(id, false);
    $('aa-comp-griglia').replaceChildren();
    messaggio('');
}

function mostraIngresso(errore = '') {
    caricamenti++;
    firmaElenco = '';
    svuotaArea();
    mostra('aa-area', false);
    mostra('aa-ingresso', true);
    $('aa-errore').textContent = errore;
    $('aa-codice').value = '';
    $('aa-classe-input').value = '';
}

function apri(lavoro, link) {
    link.onclick = () => AreaAlunni.preparaApertura(lavoro.id, lavoro.page_path);
}

let annoCorrente = null;

function scriviTitoloLavoro(elementoTitolo, lavoro) {
    const nome = titolo(lavoro.page_path);
    elementoTitolo.textContent = nome;
    if (lavoro.meta?.avvisoDocente !== true) return;
    const badge = elemento('button', null, 'aa-avviso');
    badge.type = 'button';
    badge.setAttribute('aria-label', `Leggi l’avviso: ${nome}`);
    const icona = elemento('span', '!', 'aa-avviso-icona');
    icona.setAttribute('aria-hidden', 'true');
    badge.append(icona, 'Avviso');
    badge.addEventListener('click', () => mostraCorrezione(lavoro.id, { soloAvviso: true }));
    elementoTitolo.append(' ', badge);
}

function voceLavoro(lavoro, annoCorso) {
    const li = document.createElement('li');
    li.className = 'aa-lavoro';
    li.dataset.lavoroId = lavoro.id;
    const testo = document.createElement('div');
    const nome = document.createElement('p');
    nome.className = 'aa-lavoro-nome';
    scriviTitoloLavoro(nome, lavoro);
    const info = document.createElement('p');
    info.className = 'aa-lavoro-info';
    const p = percento(lavoro);
    info.textContent = `${formatData(lavoro.updated_at)} · ${statoLavoro(lavoro)}${lavoro.classe ? ` · classe ${String(lavoro.classe).replace(/\s/g, '').toLowerCase()}` : ''}`;
    testo.append(nome, info);
    const competenze = competenzeDelLavoro(lavoro, annoCorso);
    if (competenze) testo.append(competenze);
    li.append(testo);
    const href = hrefPagina(lavoro.page_path);
    if (corrette.has(lavoro.id)) {
        // La correzione si legge nella pagina dell'attività, sotto le risposte (assets/correzione-in-pagina.js).
        let b;
        if (href) {
            b = document.createElement('a');
            b.href = href;
            apri(lavoro, b);
        } else {
            b = document.createElement('button');
            b.type = 'button';
            b.addEventListener('click', () => mostraCorrezione(lavoro.id));
        }
        b.className = 'aa-azione';
        b.textContent = lavoro.meta?.statoLavoro === 'in_corso' ? 'Vedi il riscontro' : 'Vedi la correzione';
        li.append(b);
    }
    if (href) {
        const a = document.createElement('a');
        a.href = href;
        const concluso = prontoOCorretto(lavoro);
        // Quest'anno, su un'attività non collegata all'area: si apre e si continua come sempre.
        const daContinuare = !lavoro.modificabile && lavoro.school_year === annoCorrente;
        a.className = lavoro.modificabile || daContinuare ? 'aa-azione' : 'aa-azione aa-azione-lettura';
        a.textContent = concluso && lavoro.school_year === annoCorrente ? 'Apri il lavoro'
            : lavoro.modificabile ? 'Riprendi' : daContinuare ? 'Apri' : 'Rileggi';
        a.setAttribute('aria-label', `${a.textContent}: ${titolo(lavoro.page_path)}`);
        if (!daContinuare) apri(lavoro, a);
        li.append(a);
    } else {
        const s = document.createElement('span');
        s.className = 'aa-lavoro-nota';
        s.textContent = 'Lo consulta il docente';
        li.append(s);
    }
    return li;
}

function disegna(profilo, lavori) {
    annoCorrente = profilo ? profilo.anno_corrente : null;
    $('aa-saluto').textContent = 'I miei lavori';
    $('aa-avatar').textContent = profilo && profilo.pseudonimo ? profilo.pseudonimo.charAt(0).toUpperCase() : '';
    $('aa-classe').textContent = profilo && profilo.classe
        ? `Classe ${profilo.classe.toLowerCase()} · codice ${profilo.pseudonimo.toLowerCase()} · anno scolastico ${annoLabel(profilo.anno_corrente)}`
        : 'Per quest’anno non risulti ancora in una classe.';
    const lavoriAnno = lavori.filter(l => profilo && l.school_year === profilo.anno_corrente);
    mostra('aa-animazione', Number(profilo?.anno_corso) === 4);
    mostra('aa-lezione-anzianita', Number(profilo?.anno_corso) === 5);
    disegnaCompetenze(profilo);
    disegnaConsegne(lavori);
    disegnaCompiti(profilo, lavori);

    const riprendibile = lavori.find(l => l.modificabile && !prontoOCorretto(l) && hrefPagina(l.page_path));
    if (riprendibile) {
        scriviTitoloLavoro($('aa-riprendi-nome'), riprendibile);
        $('aa-riprendi-data').textContent = `Ultimo salvataggio: ${formatData(riprendibile.updated_at)} · ${statoLavoro(riprendibile)}`;
        const competenze = competenzeDelLavoro(riprendibile, profilo?.anno_corso);
        $('aa-riprendi-competenze').replaceChildren(...(competenze ? [competenze] : []));
        const link = $('aa-riprendi-link');
        link.href = hrefPagina(riprendibile.page_path);
        apri(riprendibile, link);
        const richiamo = /welfare/i.test(riprendibile.page_path) && profilo && profilo.anno_corso <= 2
            ? PAROLE_WELFARE : PAROLE[profilo && profilo.anno_corso];
        $('aa-parole').textContent = richiamo ? `${richiamo.parole}. ${richiamo.domanda}` : '';
        mostra('aa-riprendi', true);
    }

    if (!lavori.length) {
        $('aa-vuoto-link').href = (profilo && PAGINA_ANNO[profilo.anno_corso]) || 'index.html';
        mostra('aa-vuoto', true);
        return;
    }

    const perAnno = new Map();
    for (const l of lavori) {
        const k = Number.isInteger(l.school_year) ? l.school_year : -1;
        if (!perAnno.has(k)) perAnno.set(k, []);
        perAnno.get(k).push(l);
    }
    const anni = [...perAnno.keys()].sort((a, b) => b - a);
    const contenitore = $('aa-anni');
    for (const anno of anni) {
        const corrente = Boolean(profilo) && anno === profilo.anno_corrente;
        const elenco = document.createElement('ul');
        elenco.className = 'aa-elenco';
        perAnno.get(anno).forEach(l => {
            const annoCorso = corrente ? profilo.anno_corso : String(l.classe || '').trim().match(/^[1-5]/)?.[0];
            elenco.append(voceLavoro(l, annoCorso));
        });
        const blocco = document.createElement(corrente ? 'section' : 'details');
        blocco.className = 'aa-anno';
        blocco.dataset.anno = String(anno);
        const intestazione = document.createElement(corrente ? 'h3' : 'summary');
        const n = perAnno.get(anno).length;
        intestazione.textContent = `${corrente ? 'Quest’anno' : 'Anno scolastico'} ${annoLabel(anno)} · ${n} ${n === 1 ? 'lavoro' : 'lavori'}`;
        blocco.append(intestazione);
        if (!corrente) {
            const nota = document.createElement('p');
            nota.className = 'aa-nota';
            nota.textContent = 'I lavori degli anni precedenti si rileggono senza modificarli. Se rifai l’attività, quest’anno nasce un lavoro nuovo.';
            blocco.append(nota);
        }
        blocco.append(elenco);
        contenitore.append(blocco);
    }
    mostra('aa-archivio', true);
}

async function caricaArea(aggiorna = false) {
    const giro = ++caricamenti;
    if (!aggiorna) {
        svuotaArea();
        firmaElenco = '';
        mostra('aa-ingresso', false);
        mostra('aa-area', true);
        messaggio('Carico i tuoi lavori…');
    }
    try {
        const [profilo, lavori, correzioni] = await Promise.all([
            AreaAlunni.profilo(), AreaAlunni.lavori(), AreaAlunni.correzioni().catch(() => null),
            aggiorna ? null : caricaTitoli(), aggiorna ? null : caricaCurricolo(), aggiorna ? null : caricaCompiti()]);
        if (giro !== caricamenti || !AreaAlunni.attiva() || $('aa-area').hidden) return;
        const idCorretti = correzioni ? correzioni.map(c => c.id) : aggiorna ? [...corrette] : [];
        const firma = JSON.stringify([profilo, lavori, idCorretti]);
        if (aggiorna && firma === firmaElenco) return;
        firmaElenco = firma;
        corrette = new Set(idCorretti);
        messaggio('');
        const attivo = document.activeElement;
        const idAttivo = attivo?.closest('[data-lavoro-id]')?.dataset.lavoroId;
        const riprendiAttivo = attivo === $('aa-riprendi-link');
        const anniAperti = [...document.querySelectorAll('details.aa-anno[open]')].map(el => el.dataset.anno);
        if (aggiorna) svuotaArea();
        disegna(profilo, Array.isArray(lavori) ? lavori : []);
        if (aggiorna) {
            document.querySelectorAll('details.aa-anno').forEach(el => { el.open = anniAperti.includes(el.dataset.anno); });
            if (idAttivo) document.querySelector(`[data-lavoro-id="${CSS.escape(idAttivo)}"] .aa-azione`)?.focus({ preventScroll: true });
            if (riprendiAttivo && !$('aa-riprendi').hidden) $('aa-riprendi-link').focus({ preventScroll: true });
            return;
        }
        // Comparsa a cascata delle sezioni (se l'utente non ha ridotto le animazioni).
        document.querySelectorAll('#aa-area > section:not([hidden]), .aa-comp, .aa-lavoro').forEach((el, i) => {
            el.style.setProperty('--ritardo', `${Math.min(i, 14) * 60}ms`);
            el.classList.add('aa-entra');
        });
        $('aa-saluto').focus();
    } catch (errore) {
        if (giro !== caricamenti) return;
        if (errore.hint === 'sessione') {
            mostraIngresso('La sessione è scaduta: inserisci di nuovo il codice.');
        } else if (errore.hint === 'non_disponibile') {
            mostraIngresso('L’area «I miei lavori» non è disponibile in questo momento.');
        } else if (!aggiorna) {
            messaggio('Non riesco a raggiungere il sito dei salvataggi. Controlla la connessione e ricarica la pagina.');
        }
    }
}

async function aggiornaAreaInVista() {
    if (document.hidden || !AreaAlunni.attiva() || $('aa-area').hidden || !firmaElenco
        || aggiornamentoInCorso || $('aa-correzione').open) return;
    aggiornamentoInCorso = true;
    try { await caricaArea(true); } finally { aggiornamentoInCorso = false; }
}

function elemento(tag, testo, classe) {
    const el = document.createElement(tag);
    if (testo !== undefined && testo !== null) el.textContent = testo;
    if (classe) el.className = classe;
    return el;
}

async function mostraCorrezione(id, { soloAvviso = false } = {}) {
    const dialogo = $('aa-correzione');
    const corpo = $('aa-correzione-corpo');
    corpo.replaceChildren(elemento('p', soloAvviso ? 'Carico l’avviso…' : 'Carico la correzione…'));
    dialogo.showModal();
    let c;
    try { c = await AreaAlunni.correzione(id); } catch { c = null; }
    corpo.replaceChildren();
    if (!c) {
        corpo.append(elemento('p', soloAvviso ? 'L’avviso non è disponibile.' : 'La correzione non è disponibile.'));
        return;
    }
    const compito = c.tipo === 'compito';
    const h = elemento('h2', c.titolo || (compito ? 'Il tuo compito corretto' : 'La tua verifica corretta'));
    h.id = 'aa-correzione-titolo';
    corpo.append(h);
    if (soloAvviso) {
        corpo.append(elemento('p', c.avviso_docente || c.nota || 'L’avviso non è disponibile.', 'aa-commento'));
        return;
    }
    // Il compito ha solo commenti: niente voto né punti.
    if (!compito) corpo.append(elemento('p', `Voto: ${c.voto || '—'}`, 'aa-voto'),
        elemento('p', `Punti: ${String(c.totale).replace('.', ',')} su ${c.max}`, 'aa-nota'));
    if (c.nota) corpo.append(elemento('p', c.nota, 'aa-commento'));
    const sez = elemento('ul', null, 'aa-elenco');
    for (const s of c.sezioni || []) {
        const li = elemento('li', null, 'aa-lavoro aa-sezione');
        const d = elemento('div');
        d.append(elemento('p', `${s.titolo}: ${s.punti === null ? '—' : String(s.punti).replace('.', ',')} su ${s.max}`, 'aa-lavoro-nome'));
        if (s.commento) d.append(elemento('p', s.commento, 'aa-lavoro-info'));
        li.append(d);
        sez.append(li);
    }
    corpo.append(sez);
    if ((c.commenti || []).length) {
        corpo.append(elemento('h3', 'Commenti alle risposte'));
        for (const k of c.commenti) {
            const box = elemento('div', null, 'aa-commento-risposta');
            box.append(elemento('p', k.etichetta, 'aa-lavoro-nome'));
            // La risposta dell'alunno accanto alla correzione, quando il docente l'ha salvata con il commento.
            if (k.risposta) box.append(elemento('p', `La tua risposta: ${k.risposta}`, 'aa-risposta'));
            box.append(elemento('p', k.commento, 'aa-lavoro-info'));
            corpo.append(box);
        }
    }
}

function ritornoValido() {
    try {
        const r = sessionStorage.getItem('mo:alunno-ritorno');
        sessionStorage.removeItem('mo:alunno-ritorno');
        if (r && /^\/(?!\/)[A-Za-z0-9_./%-]+\.html$/.test(r)) return r;
    } catch { }
    return null;
}

$('aa-form').addEventListener('submit', async event => {
    event.preventDefault();
    const classe = $('aa-classe-input').value;
    const codice = $('aa-codice').value;
    const pulsante = $('aa-entra');
    $('aa-errore').textContent = '';
    if (!/^\s*[1-5]\s*[A-Za-z]{1,4}\s*$/.test(classe)) {
        $('aa-errore').textContent = 'Scrivi la classe con numero e lettere, tutto minuscolo: per esempio 3sb.';
        $('aa-classe-input').focus();
        return;
    }
    if (codice.replace(/[^A-Za-z0-9]/g, '').length < 2) {
        $('aa-errore').textContent = 'Scrivi il codice che usi nelle attività: cognome e iniziale.';
        $('aa-codice').focus();
        return;
    }
    pulsante.disabled = true;
    pulsante.textContent = 'Controllo…';
    try {
        const esito = await AreaAlunni.accedi(classe, codice);
        if (esito === 'ok') {
            $('aa-codice').value = '';
            $('aa-classe-input').value = '';
            const ritorno = ritornoValido();
            if (ritorno) { location.href = ritorno; return; }
            await caricaArea();
        } else if (esito === 'troppi_tentativi') {
            $('aa-errore').textContent = 'Troppi tentativi da questa rete. Aspetta qualche minuto e riprova.';
        } else if (esito === 'non_disponibile') {
            $('aa-errore').textContent = 'L’area «I miei lavori» non è disponibile in questo momento.';
        } else {
            $('aa-errore').textContent = 'Classe o codice non riconosciuti. Scrivi la classe (per esempio 3sb) e il codice ufficiale che ti ha dato il professore: cognome e iniziale del nome, senza spazi.';
        }
    } catch {
        $('aa-errore').textContent = 'Non riesco a raggiungere il sito dei salvataggi. Controlla la connessione e riprova.';
    } finally {
        pulsante.disabled = false;
        pulsante.textContent = 'Entra';
    }
});

$('aa-esci').addEventListener('click', async () => {
    await AreaAlunni.esci();
    mostraIngresso('');
    // La pagina che resta nella cronologia è quella dell'ingresso, non l'elenco dei lavori.
    history.replaceState(null, '', location.pathname);
    $('aa-classe-input').focus();
});

// Se la sessione scade mentre la pagina è aperta, o si esce da un'altra scheda, si torna all'ingresso.
window.addEventListener('mo:alunno-sessione-scaduta', () => mostraIngresso('La sessione è scaduta: inserisci di nuovo il codice.'));
// Tornando indietro dalla cache del browser dopo l'uscita, i dati non devono ricomparire.
window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (!AreaAlunni.attiva()) mostraIngresso('');
    else aggiornaAreaInVista();
});
document.addEventListener('visibilitychange', aggiornaAreaInVista);
window.setInterval(aggiornaAreaInVista, 30000);

// Se lo studente è già entrato in un'attività con classe e codice, entra direttamente anche qui.
async function avvio() {
    if (AreaAlunni.attiva()) return caricaArea();
    const id = AreaAlunni.identitaAttivita();
    if (id) {
        try {
            if (await AreaAlunni.accedi(id.classe, id.codice) === 'ok') return caricaArea();
        } catch { }
    }
    mostraIngresso('');
}
avvio();
