/*
 * Media ponderata per competenze (decisione del docente, 18/12/2026).
 *
 * Il peso di ogni attività (1 semplice, 2 intermedia, 3 complessa) e la sua competenza stanno in
 * valutazione-pesi.json, generato da scripts/valutazione.py dal catalogo programmi-src/valutazione-pesi.json.
 * Qui solo i conti, uguali per Area docente, correzione e laboratorio:
 *   media = Σ(voto × peso) / Σ(peso), per ogni competenza e complessiva (ogni attività conta una volta).
 * La media è un voto proposto: il voto finale lo conferma o lo modifica il docente
 * (impianto didattico: il voto finale non è la media aritmetica ma una valutazione complessiva).
 */
(function (root) {
    'use strict';

    // «7», «7,5», «7.5», «7½», «7+» (7,25), «7-» (6,75), «7/10». Fuori da 1–10 → null.
    function votoNumero(testo) {
        if (typeof testo === 'number') return testo >= 1 && testo <= 10 ? testo : null;
        let s = String(testo ?? '').trim().replace(/\s*\/\s*10$/, '').replace(',', '.').replace('½', '.5');
        if (!s) return null;
        let delta = 0;
        if (/^\d+(\.\d+)?\+$/.test(s)) { delta = 0.25; s = s.slice(0, -1); }
        else if (/^\d+(\.\d+)?-$/.test(s)) { delta = -0.25; s = s.slice(0, -1); }
        else {
            const m = /^(\d+(?:\.\d+)?)\b/.exec(s);           // «7,5 (provvisorio: …)» → 7,5
            if (!m) return null;
            s = m[1];
        }
        const n = Number(s) + delta;
        return Number.isFinite(n) && n >= 1 && n <= 10 ? Math.round(n * 100) / 100 : null;
    }

    const testoVoto = n => n === null || n === undefined ? '—'
        : String(Math.round(n * 100) / 100).replace('.', ',');

    // Livello dalla media: soglie in valutazione-pesi.json (6 base, 7,5 intermedio, 9 avanzato).
    function livello(media, soglie) {
        if (media === null || media === undefined) return '';
        const elenco = (soglie || LIVELLI).slice().sort((a, b) => a.da - b.da);
        let scelto = elenco[0].livello;
        for (const s of elenco) if (media + 1e-9 >= s.da) scelto = s.livello;
        return scelto;
    }
    const LIVELLI = [{ da: 0, livello: 'non raggiunto' }, { da: 6, livello: 'base' },
                     { da: 7.5, livello: 'intermedio' }, { da: 9, livello: 'avanzato' }];

    // Anno scolastico (settembre–agosto) e quadrimestre (il primo finisce il 31 gennaio), ora di Roma.
    function periodo(data, finePrimo) {
        const d = data instanceof Date ? data : new Date(data);
        if (!Number.isFinite(d.getTime())) return null;
        const parti = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' })
            .format(d).split('-').map(Number);
        const [a, m, g] = parti;
        const anno = m >= 9 ? a : a - 1;
        const [fm, fg] = String(finePrimo || '01-31').split('-').map(Number);
        const primo = m >= 9 || m < fm || (m === fm && g <= fg);
        return { anno, quadrimestre: primo ? 1 : 2 };
    }

    // voti: [{ voto (numero o testo), peso, competenze: ['C2', …] }]
    function media(voti, soglie) {
        const validi = voti.map(v => ({ ...v, n: votoNumero(v.voto) }))
            .filter(v => v.n !== null && Number(v.peso) > 0);
        const somma = lista => {
            const p = lista.reduce((t, v) => t + Number(v.peso), 0);
            return p ? Math.round(lista.reduce((t, v) => t + v.n * Number(v.peso), 0) / p * 100) / 100 : null;
        };
        const perCompetenza = {};
        for (const v of validi) for (const c of v.competenze || []) (perCompetenza[c] ||= []).push(v);
        const competenze = Object.keys(perCompetenza).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
            .map(c => {
                const m = somma(perCompetenza[c]);
                return { competenza: c, media: m, livello: livello(m, soglie), attivita: perCompetenza[c].length,
                         pesi: perCompetenza[c].reduce((t, v) => t + Number(v.peso), 0) };
            });
        const complessiva = somma(validi);
        return { complessiva, livello: livello(complessiva, soglie), attivita: validi.length, competenze };
    }

    // Proposta di voto in decimi, arrotondata al mezzo voto (come le verifiche).
    const mezzoVoto = n => n === null || n === undefined ? null : Math.round(n * 2) / 2;

    // Percorso di pagina come in valutazione-pesi.json: senza dominio, prefisso, query e barra iniziale.
    function chiavePagina(percorso) {
        let p = String(percorso || '');
        try { p = decodeURIComponent(p); } catch { }
        return p.replace(/^https?:\/\/[^/]+/, '').split(/[?#]/)[0]
            .replace(/^\/?metodologieoperative(?=\/)/, '').replace(/^\/+/, '');
    }

    // Voto automatico salvato dalla pagina (es. gls_voto_tappe): cerca il campo nei dati dell'elaborato.
    function votoAutomatico(dati, campo) {
        if (!dati || !campo) return null;
        const visita = o => {
            if (!o || typeof o !== 'object') return undefined;
            if (Object.prototype.hasOwnProperty.call(o, campo)) return o[campo];
            for (const x of Object.values(o)) { const r = visita(x); if (r !== undefined) return r; }
            return undefined;
        };
        const valore = visita(dati);
        const n = votoNumero(valore);
        return n === null ? null : { voto: n, testo: String(valore), provvisorio: /provvisorio/i.test(String(valore)) };
    }

    let catalogo = null;
    function carica(base) {
        if (!catalogo) {
            const url = new URL('valutazione-pesi.json', base || document.baseURI);
            catalogo = fetch(url, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
        }
        return catalogo;
    }

    const api = { votoNumero, testoVoto, livello, periodo, media, mezzoVoto, chiavePagina, votoAutomatico, carica, LIVELLI };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MOValutazione = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
