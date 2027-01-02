/*
 * Sessione dell'alunno («I miei lavori»).
 *
 * Classe e codice di sempre (quelli delle attività) si scambiano con un token di sessione, verificato
 * dal database a ogni chiamata. Il token sta in sessionStorage; una copia con battito (vedi COPIA) lo porta alle
 * schede nuove dello stesso browser finché una scheda con la sessione è aperta. Vale per la scheda in cui si è entrati (e per le
 * attività aperte nella stessa scheda) e sparisce chiudendola. Nessun identificativo nell'URL.
 * Usato da area_alunni.html e da assets/progress.js.
 */
const RPC_PROD = 'https://ruplzgcnheddmqqdephp.supabase.co';
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ1cGx6Z2NuaGVkZG1xcWRlcGhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxMTYyMjksImV4cCI6MjA3NTY5MjIyOX0.tOLIkgi5yTt61_0rMlXUqxnbil4DLD7kBaqZBVAv1CI';
const CHIAVE = 'mo:alunno-sessione';
const CHIAVE_APRI = 'mo:alunno-apri';
const PREFISSO_BOZZA = 'mo:alunno-bozza:';
// Ricorda che in questa scheda si era entrati con il codice personale: se la sessione scade,
// le attività non devono ripiegare da sole sul vecchio accesso con classe e codice.
const ERA_ATTIVO = 'mo:alunno-era-attivo';

// Anteprima locale: solo su localhost si può puntare a un backend di collaudo, mai in produzione.
export function apiBase() {
    try {
        const host = window.location.hostname;
        if (host === 'localhost' || host === '127.0.0.1') {
            const locale = window.localStorage.getItem('mo:api-locale');
            if (locale && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(locale)) return locale;
        }
    } catch { }
    return RPC_PROD;
}

// Le attività del sito si aprono anche in schede nuove (elenco dei materiali, rubrica del dossier):
// una copia della sessione in localStorage le fa entrare subito, ma vale solo finché almeno una
// scheda con la sessione resta aperta. Ogni scheda la rinnova (battito); chiuso il browser, la copia
// smette di valere entro VALIDITA_COPIA. L'uscita da una scheda chiude tutte le altre.
const COPIA = 'mo:alunno-sessione-copia';
const USCITA = 'mo:alunno-uscita';
const BATTITO = 20000;
// Le schede in secondo piano rallentano i timer fino a un minuto: margine ampio.
const VALIDITA_COPIA = 180000;

function valida(s) {
    return Boolean(s && typeof s.token === 'string' && /^[0-9a-f]{64}$/.test(s.token) && Date.parse(s.scade) > Date.now());
}

function leggiPropria() {
    try {
        const s = JSON.parse(window.sessionStorage.getItem(CHIAVE) || 'null');
        if (valida(s)) return s;
    } catch { }
    return null;
}

function leggiCopia() {
    try {
        const c = JSON.parse(window.localStorage.getItem(COPIA) || 'null');
        if (c && valida(c.sessione) && Date.now() - Number(c.battito) < VALIDITA_COPIA) return c;
    } catch { }
    return null;
}

function scriviCopia(valore) {
    try {
        if (!valore) { window.localStorage.removeItem(COPIA); return; }
        window.localStorage.setItem(COPIA, JSON.stringify({
            sessione: valore,
            profilo: window.sessionStorage.getItem('mo:alunno-profilo'),
            battito: Date.now(),
        }));
    } catch { }
}

// Una scheda senza sessione propria adotta quella della copia, insieme al profilo per le bozze.
function adotta() {
    const c = leggiCopia();
    if (!c) return null;
    try {
        window.sessionStorage.setItem(CHIAVE, JSON.stringify(c.sessione));
        window.sessionStorage.setItem(ERA_ATTIVO, '1');
        if (c.profilo) window.sessionStorage.setItem('mo:alunno-profilo', c.profilo);
    } catch { }
    return c.sessione;
}

function leggi() {
    return leggiPropria() || adotta();
}

function scrivi(valore) {
    try {
        if (valore) window.sessionStorage.setItem(CHIAVE, JSON.stringify(valore));
        else window.sessionStorage.removeItem(CHIAVE);
    } catch { }
    scriviCopia(valore);
}

function annunciaScadenza() {
    try { window.dispatchEvent(new CustomEvent('mo:alunno-sessione-scaduta')); } catch { }
}

async function rpc(nome, args, opzioni) {
    let res;
    try {
        const endpoint = opzioni?.funzioneEdge ? 'functions/v1' : 'rest/v1/rpc';
        res = await fetch(`${apiBase()}/${endpoint}/${nome}`, {
            method: 'POST',
            keepalive: Boolean(opzioni && opzioni.keepalive),
            cache: 'no-store',
            signal: opzioni?.signal,
            credentials: 'omit',
            headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(args || {})
        });
    } catch {
        const errore = new Error('rete non raggiungibile');
        errore.hint = 'rete';
        throw errore;
    }
    const testo = await res.text();
    let dati = null;
    try { dati = testo ? JSON.parse(testo) : null; } catch { dati = null; }
    if (!res.ok) {
        const errore = new Error((dati && dati.message) || `HTTP ${res.status}`);
        errore.code = dati && dati.code;
        errore.hint = (dati && dati.hint) || (res.status >= 500 ? 'rete' : null);
        throw errore;
    }
    return dati;
}

async function chiama(nome, args, opzioni) {
    const s = leggi();
    if (!s) {
        const errore = new Error('sessione scaduta');
        errore.code = '42501';
        errore.hint = 'sessione';
        throw errore;
    }
    try {
        return await rpc(nome, Object.assign({ p_token: s.token }, args || {}), opzioni);
    } catch (errore) {
        if (errore.code === '42501' && (errore.hint === 'sessione' || errore.hint === 'non_disponibile')) {
            scrivi(null);
            annunciaScadenza();
        }
        throw errore;
    }
}

function pulisciBozze() {
    try {
        const s = window.sessionStorage;
        for (let i = s.length - 1; i >= 0; i--) {
            const k = s.key(i);
            if (k && (k.startsWith(PREFISSO_BOZZA) || k.startsWith('mo:tutor-conversazione') || k === CHIAVE_APRI
                || k === 'mo:alunno-profilo')) s.removeItem(k);
        }
    } catch { }
}

function annunciaAggiornamento() {
    window.dispatchEvent(new CustomEvent('mo:alunno-sessione-aggiornata'));
}

export const AreaAlunni = {
    attiva: () => Boolean(leggi()),

    eraAttiva() {
        leggi();
        try { return window.sessionStorage.getItem(ERA_ATTIVO) === '1'; } catch { return false; }
    },

    async accedi(classe, codice) {
        const righe = await rpc('alunni_accesso', { p_classe: String(classe || ''), p_codice: String(codice || '') });
        const riga = Array.isArray(righe) ? righe[0] : righe;
        if (riga && riga.esito === 'ok' && riga.token) {
            const precedente = this.profiloSalvato();
            scrivi({ token: riga.token, scade: riga.scade_il });
            try { window.sessionStorage.setItem(ERA_ATTIVO, '1'); } catch { }
            // Le bozze restano solo se rientra lo stesso alunno: lo si controlla col profilo.
            try {
                const p = await this.profilo();
                if (!precedente || precedente.pseudonimo !== p.pseudonimo || precedente.classe !== p.classe) pulisciBozze();
                window.sessionStorage.setItem('mo:alunno-profilo', JSON.stringify({ pseudonimo: p.pseudonimo, classe: p.classe }));
            } catch { pulisciBozze(); }
            scriviCopia(leggiPropria());
            annunciaAggiornamento();
        }
        return riga ? riga.esito : 'non_riconosciuto';
    },

    async esci() {
        const s = leggi();
        scrivi(null);
        // Le altre schede aperte escono insieme a questa.
        try { window.localStorage.setItem(USCITA, String(Date.now())); } catch { }
        pulisciBozze();
        annunciaAggiornamento();
        if (document.querySelector('script[src^="/assets/tutor-del-prof.js"]')) {
            this.messaggioTutorSito({ operazione: 'esci' }, AbortSignal.timeout(3000))
                .catch(() => {}).finally(annunciaAggiornamento);
        }
        try { window.sessionStorage.removeItem(ERA_ATTIVO); } catch { }
        // Anche classe e codice inseriti nelle attività: sul computer condiviso chi arriva dopo non entra al posto suo.
        try {
            for (const k of ['mo:class', 'mo:code']) { window.localStorage.removeItem(k); window.sessionStorage.removeItem(k); }
        } catch { }
        if (s) {
            try { await rpc('alunni_esci', { p_token: s.token }); } catch { }
        }
    },

    async profilo() {
        const p = await chiama('alunni_profilo');
        try { window.sessionStorage.setItem('mo:alunno-profilo', JSON.stringify({ pseudonimo: p.pseudonimo, classe: p.classe })); } catch { }
        return p;
    },

    // Classe e codice già inseriti in un'attività di questo browser (accesso storico), se ci sono.
    identitaAttivita() {
        try {
            const classe = window.localStorage.getItem('mo:class') || window.sessionStorage.getItem('mo:class');
            const codice = window.localStorage.getItem('mo:code') || window.sessionStorage.getItem('mo:code');
            if (classe && codice && !/^ospite$/i.test(codice)) return { classe, codice };
        } catch { }
        return null;
    },

    profiloSalvato() {
        try { return JSON.parse(window.sessionStorage.getItem('mo:alunno-profilo') || 'null'); } catch { return null; }
    },

    async messaggioTutorSito(dati, signal) {
        const sessione = leggi();
        const risposta = await fetch('/api/tutor.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sessione ? { ...dati, p_token: sessione.token } : dati),
            signal,
            cache: 'no-store',
        });
        return { stato: risposta.status, dati: await risposta.json() };
    },

    lavori: () => chiama('alunni_lavori'),
    consegna: id => chiama('alunni_lavoro_consegna', { p_id: id }, { signal: AbortSignal.timeout(15000) }),
    // Gioco di benvenuto: dice se l'alunno lo ha già visto (da qualunque dispositivo) e, se richiesto, lo segna.
    giocoVisto: (chiave, segna = false) => chiama('alunni_gioco_visto',
        { p_chiave: chiave, p_segna: segna }, { signal: AbortSignal.timeout(8000) }),
    casiAnimazione: (caso = null) => chiama('alunni_animazione_casi',
        { p_caso: caso }, { signal: AbortSignal.timeout(15000) }),
    lezioneAnzianita: () => chiama('uda9-lezione', { vista: 'studente' },
        { funzioneEdge: true, signal: AbortSignal.timeout(15000) }),
    messaggioTutorAda: () => chiama('dossier-ada-tutor', {},
        { funzioneEdge: true, signal: AbortSignal.timeout(10000) }),
    laboratorioSsasApri: tappa => chiama('laboratorio_ssas_apri', { p_tappa: tappa }),
    laboratorioSsasSalva: (tappa, dati, versione) => chiama('laboratorio_ssas_salva', {
        p_tappa: tappa, p_dati: dati, p_versione: versione
    }),


    laboratorioSsasMontagna: () => chiama('laboratorio_ssas_montagna'),
    laboratorioSsasTappaPronta: (tappa, versione) =>
        chiama('laboratorio_ssas_tappa_pronta', { p_tappa: tappa, p_versione: versione }),
    laboratorioSsasCondividiRamo: (tappa, testo, simbolo, versione) =>
        chiama('laboratorio_ssas_ramo', {
            p_tappa: tappa, p_testo: testo, p_simbolo: simbolo, p_versione: versione
        }),

    // Correzioni delle verifiche che il docente ha reso visibili.
    correzioni: () => chiama('alunni_correzioni'),
    correzione: id => chiama('alunni_correzione', { p_id: id }),
    // Dialogo sulla correzione: commenti e domande dell'alunno, risposte del correttore e del docente.
    dialogo: id => chiama('alunni_dialogo', { p_id: id }),
    dialogoScrivi: (id, campo, testo) => chiama('alunni_dialogo_scrivi', { p_id: id, p_campo: campo, p_testo: testo }),

    // La pagina «I miei lavori» indica quale lavoro aprire senza metterlo nell'URL.
    preparaApertura(id, path) {
        try { window.sessionStorage.setItem(CHIAVE_APRI, JSON.stringify({ id, path })); } catch { }
    },

    async apri(path) {
        let id = null;
        try {
            const richiesta = JSON.parse(window.sessionStorage.getItem(CHIAVE_APRI) || 'null');
            window.sessionStorage.removeItem(CHIAVE_APRI);
            if (richiesta && richiesta.path === path && typeof richiesta.id === 'string') id = richiesta.id;
        } catch { }
        return chiama('alunni_lavoro_apri', { p_page_path: path, p_id: id });
    },

    salva: (path, data, versione, id, opzioni) =>
        chiama('alunni_lavoro_salva', { p_page_path: path, p_data: data, p_versione: versione || null, p_id: id || null }, opzioni),

    // Bozza della sola scheda, per non perdere ciò che non è arrivato al server. Si recupera solo
    // su richiesta esplicita e solo se appartiene allo stesso alunno.
    salvaBozza(path, data) {
        try {
            const p = this.profiloSalvato();
            window.sessionStorage.setItem(PREFISSO_BOZZA + path, JSON.stringify({
                proprietario: p ? `${p.pseudonimo}|${p.classe}` : '', data, salvata: new Date().toISOString()
            }));
            return true;
        } catch { return false; }
    },

    leggiBozza(path) {
        try {
            const b = JSON.parse(window.sessionStorage.getItem(PREFISSO_BOZZA + path) || 'null');
            const p = this.profiloSalvato();
            if (!b || !p || b.proprietario !== `${p.pseudonimo}|${p.classe}`) return null;
            return b;
        } catch { return null; }
    },

    scartaBozza(path) {
        try { window.sessionStorage.removeItem(PREFISSO_BOZZA + path); } catch { }
    }
};

if (typeof window !== 'undefined') {
    window.MOAreaAlunni = AreaAlunni;
    // Battito: finché questa scheda ha la sessione, la copia per le schede nuove resta valida.
    const battito = () => { const s = leggiPropria(); if (s) scriviCopia(s); };
    battito();
    setInterval(battito, BATTITO);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) battito(); });
    window.addEventListener('storage', evento => {
        if (evento.key === USCITA && leggiPropria()) {
            try {
                window.sessionStorage.removeItem(CHIAVE);
                window.sessionStorage.removeItem(ERA_ATTIVO);
            } catch { }
            // Anche la copia: un battito partito prima dell'uscita non deve tenerla in vita.
            scriviCopia(null);
            pulisciBozze();
            annunciaAggiornamento();
            annunciaScadenza();
        } else if (evento.key === COPIA && evento.newValue && !leggiPropria() && adotta()) {
            // Accesso fatto in un'altra scheda: vale anche qui.
            annunciaAggiornamento();
        }
    });
}
