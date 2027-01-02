/*
 * Correzione nella pagina dell'attività (decisione del titolare, 23/11/2026).
 *
 * - Docente: «Apri la correzione» apre la pagina vera dell'attività con le risposte di quell'elaborato
 *   (?docente=1&doc_class=…&doc_student=…&correzione=<id>). Sotto ogni risposta c'è il commento del
 *   docente, modificabile; in testa punti, voto (verifiche) e commento finale. Tutto si salva da solo.
 *   Ogni salvataggio è subito visibile all'alunno (decisione del titolare: correzioni sempre visibili).
 * - Alunno: aprendo la propria attività (da «I miei lavori») vede gli stessi commenti sotto le sue risposte.
 *
 * Dati: le risposte restano in public.progress; la correzione è in private.verifiche_correzioni
 * (supabase/verifiche-correzione.sql), letta con verifiche_docente_apri / alunni_correzione.
 * In modalità correzione progress.js legge le risposte da window.MOCorrezioneDati e non salva mai.
 * Si include con <script src="…/assets/correzione-in-pagina.js"> PRIMA di progress.js.
 * Gli elementi aggiunti non hanno name né id: collectData() di progress-global non li raccoglie.
 */
(function () {
    'use strict';
    if (window.MOCorrezioneAvviata) return;
    window.MOCorrezioneAvviata = true;

    const VERSIONE = '20261219dialogo';
    const sorgente = document.currentScript && document.currentScript.src;
    if (!sorgente) return;
    const BASE = new URL('.', sorgente);
    const params = new URLSearchParams(location.search);
    const idCorrezione = params.get('correzione');
    const modoDocente = params.has('correzione') && params.get('docente') === '1';

    const NASCOSTI = ['openQuestionLabels', 'completed', 'current', 'caseIndex'];
    const ZONA = 'mo-corr';                       // classe di tutto ciò che aggiunge questo script
    const ripristino = new Promise(risolvi => {
        window.addEventListener('mo:progress-restored', evento => risolvi(evento.detail?.data), { once: true });
    });

    // ---------- utilità ----------
    const pulisci = t => String(t || '').replace(/\s+/g, ' ').trim();
    function el(tag, classe, testo) {
        const n = document.createElement(tag);
        if (classe) n.className = classe;
        if (testo !== undefined && testo !== null) n.textContent = testo;
        return n;
    }
    function testoRisposta(v) {
        if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '';
        if (Array.isArray(v)) return v.join(', ');
        if (typeof v === 'boolean') return v ? 'sì' : 'no';
        if (typeof v === 'object') return JSON.stringify(v);
        return String(v);
    }
    // Pesi e conti della media ponderata (assets/valutazione-ponderata.js), caricati solo per la correzione.
    let valutazione = null;
    function caricaValutazione() {
        if (window.MOValutazione) return Promise.resolve(window.MOValutazione);
        return valutazione ||= new Promise(risolvi => {
            const s = document.createElement('script');
            s.src = new URL(`valutazione-ponderata.js?v=${VERSIONE}`, BASE).href;
            s.onload = () => risolvi(window.MOValutazione || null);
            s.onerror = () => risolvi(null);
            document.head.append(s);
        });
    }
    function percorsoPagina() {
        let p = location.pathname;
        try { p = decodeURIComponent(p); } catch { }
        return p.replace(/^\/metodologieoperative(?=\/)/, '');
    }
    function stile() {
        if (document.getElementById('mo-corr-stile')) return;
        const s = el('style');
        s.id = 'mo-corr-stile';
        s.textContent = `
.mo-corr-box{margin:.5rem 0 1rem;padding:.6rem .8rem;border-left:4px solid #d6105f;background:#fdeef4;border-radius:.4rem;color:#4a0d27;font:inherit;text-align:left}
.mo-corr-box strong{display:block;font-size:.9rem;color:#9b0d47;margin-bottom:.25rem}
.mo-corr-box p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.mo-corr-box textarea{display:block;width:100%;box-sizing:border-box;min-height:3.2rem;padding:.45rem;border:1px solid #e6a3bf;border-radius:.3rem;font:inherit;background:#fff;color:#2a0a17;resize:vertical}
.mo-corr-pannello{display:block;margin:1rem auto;max-width:60rem;padding:1rem 1.2rem;border:2px solid #17385a;border-radius:.6rem;background:#fff;color:#17385a;text-align:left;font:inherit}
.mo-corr-pannello h2{margin:.1rem 0 .5rem;font-size:1.3rem;color:#17385a}
.mo-corr-autore{margin:.1rem 0 .6rem;padding:.35rem .6rem;border-radius:.4rem;font-size:.95rem;background:#eaf0f4}
.mo-corr-autore[data-autore=qwen]{background:#fff1e6;color:#8a3b00;font-weight:700}
.mo-corr-autore[data-autore=claude],.mo-corr-autore[data-autore=gpt]{background:#f1edff;color:#4b3a8f}
.mo-corr-pannello h3{margin:1rem 0 .4rem;font-size:1.05rem;color:#17385a}
.mo-corr-pannello label{display:block;font-weight:700;margin:.5rem 0 .2rem}
.mo-corr-pannello input,.mo-corr-pannello textarea{font:inherit;box-sizing:border-box;padding:.4rem;border:1px solid #9eb2cb;border-radius:.3rem;background:#fff;color:#17385a}
.mo-corr-pannello textarea{width:100%;min-height:3rem}
.mo-corr-pannello input{width:6.5rem}
.mo-corr-voto{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem 1rem;padding:.6rem .9rem;border-radius:.45rem;background:#17385a;color:#fff;font-weight:700;margin:.5rem 0}
.mo-corr-voto strong{font-size:1.7rem}
.mo-corr-peso{margin:.2rem 0;font-size:.92rem;color:#334155}
.mo-corr-sezioni{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:.6rem}
.mo-corr-sezione{border:1px solid #b3c6de;border-radius:.4rem;padding:.4rem .7rem .6rem;background:#f5f8fc}
.mo-corr-sezione p{margin:.2rem 0;white-space:pre-wrap}
.mo-corr-azioni{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-top:.8rem}
.mo-corr-azioni button{font:inherit;cursor:pointer;padding:.5rem .9rem;border-radius:.4rem;border:1px solid #17385a;background:#fff;color:#17385a}
.mo-corr-azioni button.mo-corr-primario{background:#d6105f;border-color:#d6105f;color:#fff}
.mo-corr-stato{font-weight:700;margin:.3rem 0}
.mo-corr-salvataggio{position:fixed;left:.8rem;bottom:.8rem;z-index:9999;padding:.35rem .7rem;border-radius:.4rem;background:#17385a;color:#fff;font:600 .85rem/1.3 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.2)}
.mo-corr-altri .mo-corr-box{background:#fff7fa}
.mo-corr-domanda{font-weight:700;margin:.2rem 0}
.mo-corr-campo-bloccato{opacity:.95}
.mo-corr-esito{margin:.45rem 0 .75rem;padding:.4rem .65rem;border-left:3px solid currentColor;font-weight:600}
.mo-corr-esito[data-esito="corretta"]{color:#15603f;background:#eefaf2}
.mo-corr-esito[data-esito="errata"]{color:#892341;background:#fff2f5}
.mo-corr-esito[data-esito="indeterminata"]{color:#654518;background:#fff8e6}
.mo-dialogo{margin-top:.55rem;padding-top:.45rem;border-top:1px dashed #e6a3bf}
.mo-dialogo-msg{margin:.35rem 0;padding:.4rem .6rem;border-radius:.4rem;background:#fff;border:1px solid #f0c5d6}
.mo-dialogo-msg[data-autore=alunno]{background:#eef4fb;border-color:#b3c6de;color:#17385a}
.mo-dialogo-msg[data-autore=docente]{background:#eefaf2;border-color:#9fd3b4;color:#15603f}
.mo-dialogo-chi{display:block;font-size:.8rem;font-weight:700;opacity:.85;margin-bottom:.15rem}
.mo-dialogo button{font:inherit;cursor:pointer;margin-top:.35rem;padding:.4rem .8rem;border-radius:999px;border:1px solid #d6105f;background:#fff;color:#d6105f;min-height:2.4rem}
.mo-dialogo button.mo-dialogo-invia{background:#d6105f;color:#fff}
.mo-dialogo-esito{font-size:.9rem;margin:.3rem 0 0}
.mo-dialogo-docente .mo-dialogo-msg[data-autore=alunno]{background:#eef4fb}
body[data-mo-correzione="docente"] #mo-salva,body[data-mo-correzione="docente"] #mo-barra .mo-stato{display:none!important}
`;
        document.head.appendChild(s);
    }

    // ---------- configurazione delle pagine correggibili ----------
    let configPromise = null;
    function config() {
        if (!configPromise) {
            configPromise = fetch(new URL(`verifiche-correzione.json?v=${VERSIONE}`, BASE), { cache: 'no-cache' })
                .then(r => r.json()).then(j => j.verifiche || []).catch(() => []);
        }
        return configPromise;
    }
    async function verificaDellaPagina(chiave) {
        const elenco = await config();
        if (chiave) return elenco.find(v => v.chiave === chiave) || null;
        const qui = percorsoPagina();
        return elenco.find(v => [v.pagina, ...(v.alias || [])].some(p => qui === '/' + String(p).replace(/^\//, ''))) || null;
    }

    // Campi dell'elaborato come [percorso, valore]; stessa logica della vista elenco (verifiche-correzione.js).
    function campiPiatti(data, v) {
        const nascosti = [...NASCOSTI, ...((v && v.nascosti) || [])];
        const fuori = k => k.split('.').some(p => p.startsWith('_') || /^stat(e|o_)/.test(p))
            || nascosti.some(n => n.startsWith('^') ? new RegExp(n).test(k) : k === n || k.startsWith(`${n}.`));
        const espandi = ['openAnswers', ...((v && v.espandi) || [])];
        const out = [];
        const visita = (valore, percorso) => {
            if (fuori(percorso)) return;
            const separa = Array.isArray(valore) && espandi.some(n => percorso === n || percorso.startsWith(`${n}.`));
            if (valore && typeof valore === 'object' && (!Array.isArray(valore) || separa)) {
                for (const [k, x] of Object.entries(valore)) visita(x, percorso ? `${percorso}.${k}` : k);
            } else out.push([percorso, valore]);
        };
        for (const [k, x] of Object.entries(data || {})) visita(x, k);
        return out;
    }

    // ---------- dove sta un campo nella pagina ----------
    const fuoriZona = n => !n.closest(`.${ZONA}, #mo-barra, #mo-area-avviso`);
    const campoModulo = n => n.matches('input, textarea, select');
    function elementiDelCampo(campo, v) {
        const mappa = (v && v.campi) || {};
        for (const [regola, modello] of Object.entries(mappa)) {
            const m = new RegExp(regola).exec(campo);
            if (!m) continue;
            const selettore = modello.replace(/\$(\d)/g, (_, i) => CSS.escape(m[Number(i)] || ''));
            try { return [...document.querySelectorAll(selettore)].filter(fuoriZona); } catch { return []; }
        }
        let gruppo = [...document.getElementsByName(campo)].filter(n => /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) && fuoriZona(n));
        if (!gruppo.length) {
            const perId = document.getElementById(campo);
            if (perId && fuoriZona(perId)) gruppo = [perId];
        }
        if (!gruppo.length) {
            try { gruppo = [...document.querySelectorAll(`[data-id="${CSS.escape(campo)}"]`)].filter(fuoriZona); } catch { }
        }
        return gruppo;
    }
    function antenatoComune(nodi) {
        let a = nodi[0].parentElement;
        while (a && !nodi.every(n => a.contains(n))) a = a.parentElement;
        return a;
    }
    // Inserisce il riquadro del commento sotto la risposta (o in fondo al gruppo di scelte).
    function inserisci(gruppo, box) {
        if (gruppo.length > 1) {
            const contenitore = antenatoComune(gruppo);
            if (contenitore && !/^(BODY|MAIN|FORM|HTML)$/.test(contenitore.tagName)) { contenitore.append(box); return; }
            gruppo[gruppo.length - 1].after(box);
            return;
        }
        const n = gruppo[0];
        if (n.type === 'hidden' || getComputedStyle(n).display === 'none') { (n.parentElement || n).append(box); return; }
        const etichetta = n.closest('label');
        if (etichetta && etichetta.querySelectorAll('input,textarea,select').length === 1) { etichetta.after(box); return; }
        n.after(box);
    }
    function etichettaDom(gruppo) {
        const n = gruppo[0];
        if (gruppo.length === 1 && n.id) {
            const l = document.querySelector(`label[for="${CSS.escape(n.id)}"]`);
            if (l && pulisci(l.textContent)) return pulisci(l.textContent).slice(0, 240);
        }
        const base = gruppo.length > 1 ? antenatoComune(gruppo) : n;
        const blocco = base && base.closest('.open-question, .case-field, .question, .question-block, .domanda, fieldset, .form-group, .input-group, li, tr, .card, section');
        if (blocco) {
            const t = blocco.querySelector('legend, h2, h3, h4, h5, .question-text, .question-title, .domanda-testo, label, strong, p');
            if (t && pulisci(t.textContent)) return pulisci(t.textContent).slice(0, 240);
        }
        return '';
    }

    function mostraEsitiRadio(dati, campiCorretti) {
        if (!dati) return;
        const gestiti = new Set();
        document.querySelectorAll('input[type="radio"]:is([data-corretta], [data-mo-scelta-ambigua])').forEach(n => {
            if (n.closest('[data-mo-esito-proprio]')) return;
            const campo = n.name || n.id;
            if (!campo || gestiti.has(campo) || (campiCorretti && !campiCorretti.has(campo))) return;
            gestiti.add(campo);
            const opzioni = n.name ? [...document.getElementsByName(n.name)].filter(el => el.type === 'radio') : [n];
            const scelta = opzioni.find(el => el.checked);
            const attesa = opzioni.find(el => el.hasAttribute('data-corretta'));
            const ambigua = !scelta && opzioni.some(el => el.hasAttribute('data-mo-scelta-ambigua'));
            if (dati[campo] == null || dati[campo] === '' || (!ambigua && !(scelta && attesa))) return;
            const esito = ambigua ? 'indeterminata' : scelta === attesa ? 'corretta' : 'errata';
            const etichetta = radio => {
                const contenitore = radio.closest('.option, .quiz-option, label');
                return pulisci((contenitore || radio.labels?.[0])?.textContent);
            };
            const commento = scelta?.dataset.commento || attesa?.closest('[data-spiegazione]')?.dataset.spiegazione;
            const testo = ambigua ? 'Il salvataggio registra una scelta, ma non indica quale opzione.'
                : esito === 'corretta' ? 'Risposta corretta.'
                    : `Risposta errata.${etichetta(attesa) ? ` Risposta attesa: ${etichetta(attesa)}` : ''}`;
            const box = el('p', `mo-corr-esito ${ZONA}`, [testo, commento].filter(Boolean).join(' '));
            box.dataset.esito = esito;
            inserisci(opzioni, box);
        });
    }

    // Le verifiche si aprono con una password di classe: chi guarda una correzione entra direttamente.
    function sbloccaPagina() {
        const blocco = document.getElementById('lock-screen');
        if (blocco) {
            blocco.style.display = 'none';
            const contenuto = document.getElementById('verification-content');
            if (contenuto) contenuto.style.display = 'block';
            const stampa = document.getElementById('print-actions');
            if (stampa) stampa.style.display = 'flex';
        }
        if (typeof window.sbloccaVerifica === 'function') { try { window.sbloccaVerifica(true); } catch { } }
    }

    // ================================================================
    // DOCENTE
    // ================================================================
    function assicuraDocente() {
        if (window.MODocente) return Promise.resolve();
        return new Promise(risolvi => {
            const s = el('script');
        s.src = new URL('docente-accesso.js?v=20261213adaia', BASE).href;
            s.onload = s.onerror = () => risolvi();
            document.head.appendChild(s);
        });
    }

    if (modoDocente) {
        const elaborato = assicuraDocente().then(() => {
            if (!/^[0-9a-f-]{36}$/i.test(idCorrezione) || !window.MODocente?.attivo()) return null;
            return window.MODocente.chiama('verifiche_docente_apri', { p_id: idCorrezione });
        }).then(async c => {
            const v = await verificaDellaPagina();
            return c && v && v.chiave === c.chiave && c.id === idCorrezione.toLowerCase() ? c : null;
        }).catch(errore => { console.warn('[Correzione] elaborato non disponibile:', errore); return null; });
        // progress.js usa queste risposte al posto di quelle dell'anno corrente.
        window.MOCorrezioneDati = elaborato.then(c => (c && c.data) || null);
        const pronto = () => avviaDocente(elaborato);
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pronto); else pronto();
    } else {
        // L'ascolto parte subito: progress.js annuncia il lavoro aperto («mo:area-alunni») appena lo carica.
        avviaAlunno();
    }

    async function avviaDocente(elaboratoPromise) {
        stile();
        document.body.setAttribute('data-mo-correzione', 'docente');
        const c = await elaboratoPromise;
        const pannello = el('section', `mo-corr-pannello ${ZONA}`);
        pannello.setAttribute('aria-label', 'Correzione del docente');
        (document.querySelector('main') || document.body).prepend(pannello);
        if (!c) {
            pannello.append(el('h2', null, 'Correzione'),
                el('p', null, 'Per correggere entra prima nell’Area docente con la tua password, poi riapri la correzione da lì.'));
            const a = el('a', null, 'Vai all’Area docente');
            a.href = new URL('../area_docente.html', BASE).href;
            pannello.append(a);
            return;
        }
        sbloccaPagina();
        // Verifica sull'IA: all'apertura ricarica anche le risposte rimaste in questo browser; si rimettono
        // quelle dell'elaborato.
        const rimetti = () => {
            if (typeof window.applySnapshotToForm === 'function' && c.data && c.data.inputs) {
                try { window.applySnapshotToForm(c.data); } catch { }
            }
        };
        window.addEventListener('mo:progress-restored', () => setTimeout(rimetti, 0));
        setTimeout(rimetti, 800);
        const v = await verificaDellaPagina(c.chiave);
        const rubrica = v?.rubrica;
        const compito = !rubrica && ((v && v.tipo === 'compito') || (c.bozza && c.bozza.tipo === 'compito'));
        const bozza = c.bozza ? JSON.parse(JSON.stringify(c.bozza)) : {};
        let revisione = c.revisione || 0;
        let visibile = Boolean(c.pubblicata);
        let bloccato = false;                       // conflitto con un'altra scheda

        const piatti = new Map(campiPiatti(c.data, v));
        const commenti = new Map();                 // campo → { etichetta, commento, risposta }
        (bozza.commenti || []).forEach(k => commenti.set(k.campo, {
            etichetta: k.etichetta || '', commento: k.commento || '', risposta: k.risposta, originale: k
        }));
        // Ordine della pagina: prima le risposte salvate, poi i commenti per blocco.
        const ordine = [...piatti.keys()];
        for (const k of (bozza.commenti || []).map(x => x.campo)) if (!ordine.includes(k)) ordine.push(k);
        // Campi da commentare: le risposte date e quelle già commentate.
        const daCommentare = ordine.filter(k => commenti.has(k) || (piatti.get(k) !== false && testoRisposta(piatti.get(k))));

        // --- pannello in testa ---
        const anno = Number(c.school_year);
        pannello.append(el('h2', null, `Correzione · ${String(c.class_code).toLowerCase()} · ${String(c.student_code).toLowerCase()} · ${anno}/${String((anno + 1) % 100).padStart(2, '0')}`));
        let etichettaAutore = null;
        {   // [CLAUDE 2026-12-18] chi ha scritto l'ultima versione della correzione
            const firma = String(bozza.rivista_da || '').toLowerCase();
            const chi = ['docente', 'claude', 'gpt'].includes(firma) ? firma : bozza.autore === 'qwen-locale' ? 'qwen' : '';
            const testi = { qwen: 'Scritta da Qwen (correttore automatico): non ancora rivista da te. Se la modifichi, diventa tua.',
                            claude: 'Ultima versione scritta da Claude.', gpt: 'Ultima versione scritta da GPT.',
                            docente: 'Ultima versione salvata da te.' };
            if (chi) { etichettaAutore = el('p', 'mo-corr-autore', testi[chi]); etichettaAutore.dataset.autore = chi; pannello.append(etichettaAutore); }
        }
        if (rubrica && c.data?.[v.consegna] !== true) {
            pannello.append(el('p', null, 'Il dossier è ancora in bozza. Potrai correggerlo dopo la consegna.'));
            return;
        }
        pannello.append(el('p', null, rubrica
            ? 'Leggi le risposte, usa la rubrica per proporre una valutazione e controlla i cinque punteggi. L’alunno riceverà la correzione quando premi «Pubblica correzione».'
            : 'Questa è la pagina dell’alunno con le sue risposte, che qui non si possono modificare. Scrivi i commenti nei riquadri rosa sotto le risposte: si salvano da soli e l’alunno li vede subito.'));
        const statoVis = el('p', 'mo-corr-stato');
        statoVis.setAttribute('role', 'status');
        pannello.append(statoVis);

        const sezioniInput = [];
        let votoInput = null;
        let totaleP = null;
        if (!compito && v && Array.isArray(v.sezioni)) {
            pannello.append(el('h3', null, rubrica ? 'Valutazione con la rubrica' : 'Valutazione per sezione'));
            const griglia = el('div', 'mo-corr-sezioni');
            const perSezione = new Map((bozza.sezioni || []).map(s => [s.id, s]));
            v.sezioni.forEach(s => {
                const b = perSezione.get(s.id) || {};
                const box = el('div', 'mo-corr-sezione');
                const lp = el('label', null, `${s.titolo} (max ${s.max})`);
                const punti = el('input');
                punti.type = 'text'; punti.inputMode = 'decimal'; punti.maxLength = 5;
                punti.setAttribute('aria-label', `Punti: ${s.titolo}`);
                punti.value = b.punti === null || b.punti === undefined ? '' : String(b.punti).replace('.', ',');
                const comm = el('textarea');
                comm.rows = 2; comm.placeholder = 'Commento sulla sezione';
                comm.setAttribute('aria-label', `Commento: ${s.titolo}`);
                comm.value = b.commento || '';
                box.append(lp, punti, comm);
                griglia.append(box);
                sezioniInput.push({ s, punti, comm });
            });
            pannello.append(griglia);
            totaleP = el('p');
            const lv = el('label', null, 'Voto finale');
            votoInput = el('input');
            votoInput.type = 'text'; votoInput.inputMode = 'decimal'; votoInput.maxLength = 6;
            votoInput.setAttribute('aria-label', 'Voto finale');
            votoInput.value = bozza.voto || '';
            votoInput.dataset.toccato = bozza.voto && bozza.voto !== bozza.voto_proposto ? '1' : '';
            votoInput.addEventListener('input', () => { votoInput.dataset.toccato = '1'; });
            pannello.append(totaleP, lv, votoInput);
        }
        // Compiti: voto in decimi (decisione del docente, 18/12/2026). Se la pagina calcola un voto
        // automatico (campo «votoAutomatico» in verifiche-correzione.json), la casella parte da quello.
        let VP = null, votoAuto = null;
        if (compito) {
            VP = await caricaValutazione();
            const pesi = VP && await VP.carica(new URL('..', BASE));
            const voce = pesi && pesi.attivita[VP.chiavePagina((v && v.pagina) || percorsoPagina())];
            votoAuto = VP && v && v.votoAutomatico ? VP.votoAutomatico(c.data, v.votoAutomatico) : null;
            pannello.append(el('h3', null, 'Voto in decimi'));
            if (voce) {
                const comp = voce.competenze.length ? `competenza ${voce.competenze.join(' e ')}` : 'solo media complessiva';
                pannello.append(el('p', 'mo-corr-peso', `Entra nella media ponderata con peso ${voce.peso} su 3 (${voce.livello}) · ${comp}.`));
            }
            if (votoAuto) pannello.append(el('p', 'mo-corr-peso',
                `Voto automatico della pagina: ${VP.testoVoto(votoAuto.voto)}${votoAuto.provvisorio ? ' (provvisorio: non tutte le tappe sono state svolte)' : ''}. La casella parte da qui: puoi cambiarlo.`));
            const lv = el('label', null, 'Voto (da 1 a 10)');
            votoInput = el('input');
            votoInput.type = 'text'; votoInput.inputMode = 'decimal'; votoInput.maxLength = 6;
            votoInput.setAttribute('aria-label', 'Voto del compito in decimi');
            votoInput.placeholder = 'es. 7,5';
            votoInput.value = bozza.voto || (votoAuto ? VP.testoVoto(votoAuto.voto) : '');
            votoInput.dataset.toccato = bozza.voto ? '1' : '';
            votoInput.addEventListener('input', () => { votoInput.dataset.toccato = '1'; });
            pannello.append(lv, votoInput);
        }
        const ln = el('label', null, 'Commento finale per l’alunno');
        const nota = el('textarea');
        nota.rows = 3;
        nota.setAttribute('aria-label', 'Commento finale per l’alunno');
        nota.value = bozza.nota || '';
        pannello.append(ln, nota);

        const altri = el('div', 'mo-corr-altri');
        pannello.append(altri);

        const azioni = el('div', 'mo-corr-azioni');
        const elenco = el('a', null, 'Torna all’elenco');
        elenco.href = new URL(`../verifiche_correzione.html?verifica=${encodeURIComponent(c.chiave)}&classe=${encodeURIComponent(c.class_code)}&anno=${encodeURIComponent(c.school_year)}`, BASE).href;
        azioni.append(elenco);
        if (rubrica) {
            const pubblica = el('button', 'mo-corr-primario', 'Pubblica correzione');
            pubblica.type = 'button';
            azioni.prepend(pubblica);
            pubblica.addEventListener('click', async () => {
                pubblica.disabled = true;
                await salva(true);
                pubblica.disabled = false;
            });
            if (v.funzioneCorrezione) montaCorrezioneAssistita(pannello, v, c.id, sezioniInput, nota, programma);
        }
        pannello.append(azioni);

        const indicatore = el('div', `mo-corr-salvataggio ${ZONA}`, 'Correzione caricata');
        indicatore.setAttribute('aria-live', 'polite');
        document.body.append(indicatore);

        function regolaVoto(punti) {
            const r = (v && v.voto) || {};
            const max = v.sezioni.reduce((t, x) => t + x.max, 0);
            if (r.tipo === 'fasce') {
                const tondi = Math.round(punti);
                const f = (r.fasce || []).find(([a, b]) => tondi >= a && tondi <= b);
                return f ? f[2] : '';
            }
            return String(Math.min(10, rubrica ? Math.round(punti * 100 / max) / 10 : Math.round((punti * 10 / max) * 2) / 2)).replace('.', ',');
        }
        function aggiornaStato() {
            statoVis.textContent = bloccato
                ? 'Questa correzione è stata modificata da un’altra scheda: ricarica la pagina prima di continuare.'
                : rubrica
                  ? visibile ? 'La versione pubblicata è visibile all’alunno. Le modifiche richiedono una nuova pubblicazione.' : 'La valutazione è pronta quando hai controllato tutti e cinque i criteri.'
                  : 'La correzione è visibile all’alunno: ogni modifica gli arriva appena salvata.';
        }
        function costruisciBozza() {
            const lista = ordine.filter(k => commenti.has(k) && pulisci(commenti.get(k).commento))
                .map(k => {
                    const x = commenti.get(k);
                    const risposta = x.risposta ?? (piatti.has(k) ? testoRisposta(piatti.get(k)).slice(0, 4000) : '');
                    return { ...x.originale, campo: k, etichetta: x.etichetta || (v && v.etichette && v.etichette[k]) || k,
                             commento: x.commento.trim(), ...(risposta ? { risposta } : {}) };
                });
            const titolo = bozza.titolo || (v && v.titolo) || '';
            if (compito) return { ...bozza, tipo: 'compito', verifica: c.chiave, titolo, nota: nota.value.trim(), commenti: lista,
                                  voto: votoInput ? votoInput.value.trim() : (bozza.voto || ''),
                                  voto_proposto: votoAuto ? VP.testoVoto(votoAuto.voto) : (bozza.voto_proposto || '') };
            const sezioni = sezioniInput.map(({ s, punti, comm }) => {
                const valore = punti.value.trim();
                const n = rubrica ? (/^\d+$/.test(valore) ? Number(valore) : NaN) : parseFloat(valore.replace(',', '.'));
                return { id: s.id, titolo: s.titolo, max: s.max, punti: Number.isFinite(n) ? n : null, commento: comm.value.trim() };
            });
            const totale = sezioni.reduce((t, s) => t + (s.punti || 0), 0);
            const max = sezioni.reduce((t, s) => t + s.max, 0);
            const completa = sezioni.every(s => s.punti !== null && s.punti >= 0 && s.punti <= s.max);
            const proposto = rubrica && !completa ? '' : v ? regolaVoto(totale) : (bozza.voto_proposto || '');
            if (votoInput && !votoInput.dataset.toccato) votoInput.value = proposto;
            if (totaleP) totaleP.textContent = rubrica && !completa ? 'Completa i cinque punteggi per ottenere la proposta in decimi.'
                : `Totale ${String(totale).replace('.', ',')} su ${max} · voto proposto ${proposto || '—'}`;
            return { ...bozza, verifica: c.chiave, titolo, sezioni, totale, max, voto_proposto: proposto,
                     voto: votoInput ? votoInput.value.trim() : (bozza.voto || ''), nota: nota.value.trim(), commenti: lista };
        }

        // --- salvataggio automatico ---
        let timer = null;
        let coda = Promise.resolve();
        let sporco = false;
        function segna(messaggio) { indicatore.textContent = messaggio; }
        function programma() {
            if (bloccato) return;
            sporco = true;
            segna('Modifiche da salvare…');
            if (rubrica) { costruisciBozza(); return; }
            clearTimeout(timer);
            timer = setTimeout(() => salva(true), 1000);
        }
        function salva(pubblica) {
            clearTimeout(timer);
            coda = coda.then(async () => {
                if (bloccato) return false;
                const b = costruisciBozza();
                if (rubrica && (b.sezioni.some(s => s.punti === null) || !b.voto)) {
                    segna('Prima di pubblicare, controlla il voto e inserisci un punteggio intero per ciascun criterio.');
                    return false;
                }
                if (compito && b.voto && VP && VP.votoNumero(b.voto) === null) {
                    segna('Controlla il voto: un numero da 1 a 10, per esempio 7 o 7,5.');
                    return false;
                }
                for (const s of b.sezioni || []) {
                    if (s.punti !== null && (s.punti < 0 || s.punti > s.max)) {
                        segna(`Controlla i punti: ${s.titolo} va da 0 a ${s.max}.`);
                        return false;
                    }
                }
                sporco = false;
                segna('Salvataggio…');
                try {
                    const esito = await window.MODocente.chiama('verifiche_docente_salva',
                        { p_id: c.id, p_bozza: { ...b, rivista_da: 'docente', rivista_il: new Date().toISOString() },   // [CLAUDE 2026-12-18] firma del docente
                          p_mostra: Boolean(pubblica), p_revisione: revisione });
                    revisione = esito.revisione;
                    visibile = Boolean(esito.visibile);
                    if (etichettaAutore) { etichettaAutore.dataset.autore = 'docente'; etichettaAutore.textContent = 'Ultima versione salvata da te.'; }
                    aggiornaStato();
                    segna(`Salvato alle ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} · visibile all’alunno`);
                    return true;
                } catch (e) {
                    sporco = true;
                    if (e.code === '40001') { bloccato = true; aggiornaStato(); segna('Non salvato: ricarica la pagina.'); }
                    else segna(`Non salvato: ${window.MODocente.messaggioErrore(e)}`);
                    return false;
                }
            });
            return coda;
        }
        window.addEventListener('beforeunload', e => { if (sporco) { e.preventDefault(); e.returnValue = ''; } });

        pannello.addEventListener('input', e => { if (e.target.closest('.mo-corr-sezioni') || e.target === nota || e.target === votoInput) programma(); });
        // --- riquadri dei commenti sotto le risposte ---
        const riquadri = new Map();                 // campo → elemento
        function riquadro(campo, gruppo) {
            const x = commenti.get(campo) || { etichetta: '', commento: '' };
            if (!commenti.has(campo)) commenti.set(campo, x);
            if (!x.etichetta && gruppo) x.etichetta = (v && v.etichette && v.etichette[campo]) || etichettaDom(gruppo) || campo;
            const box = el('div', `mo-corr-box ${ZONA}`);
            box.dataset.campo = campo;
            const t = el('textarea');
            t.rows = 2;
            t.placeholder = 'Commento per l’alunno (facoltativo)';
            t.setAttribute('aria-label', `Commento del docente: ${x.etichetta || campo}`);
            t.value = x.commento;
            t.addEventListener('input', () => {
                x.commento = t.value;
                document.querySelectorAll(`.${ZONA} textarea[data-copia="${CSS.escape(campo)}"]`).forEach(o => { if (o !== t) o.value = t.value; });
                programma();
            });
            box.append(el('strong', null, 'Commento del docente'));
            if (gruppo && !gruppo.some(campoModulo) && x.etichetta) box.append(el('p', 'mo-corr-domanda', x.etichetta));
            box.append(t);
            return box;
        }
        function bloccaRisposte() {
            document.querySelectorAll('input, textarea, select').forEach(n => {
                if (!fuoriZona(n) || n.dataset.moCorrBloccato) return;
                n.dataset.moCorrBloccato = '1';
                n.classList.add('mo-corr-campo-bloccato');
                if (n.tagName === 'SELECT' || n.type === 'radio' || n.type === 'checkbox') n.disabled = true;
                else if (n.type !== 'hidden' && n.type !== 'button' && n.type !== 'submit') n.readOnly = true;
            });
        }
        let ultimiAltri = '';
        function disponi() {
            bloccaRisposte();
            for (const campo of daCommentare) {
                const esistente = riquadri.get(campo);
                if (esistente && esistente.isConnected) continue;
                const gruppo = elementiDelCampo(campo, v);
                if (!gruppo.length) continue;
                const box = riquadro(campo, gruppo);
                inserisci(gruppo, box);
                riquadri.set(campo, box);
            }
            // Commenti che ora non hanno un posto nella pagina (parte non visibile, commenti per blocco).
            const fuori = ordine.filter(k => commenti.has(k) && pulisci(commenti.get(k).commento) && !(riquadri.get(k) && riquadri.get(k).isConnected));
            const firma = fuori.join('|');
            if (firma === ultimiAltri || altri.contains(document.activeElement)) return;
            ultimiAltri = firma;
            altri.replaceChildren();
            if (!fuori.length) return;
            altri.append(el('h3', null, 'Commenti su parti che ora non sono in vista'),
                el('p', null, 'Quando la domanda è presente nella pagina, il commento compare anche sotto la risposta.'));
            for (const k of fuori) {
                const x = commenti.get(k);
                const box = el('div', 'mo-corr-box');
                box.append(el('p', 'mo-corr-domanda', x.etichetta || k));
                const risposta = piatti.has(k) ? testoRisposta(piatti.get(k)) : x.risposta;
                if (risposta) box.append(el('p', null, `Risposta salvata: ${risposta}`));
                const t = el('textarea');
                t.rows = 2;
                t.dataset.copia = k;
                t.setAttribute('aria-label', `Commento del docente: ${x.etichetta || k}`);
                t.value = x.commento;
                t.addEventListener('input', () => { x.commento = t.value; programma(); });
                box.append(t);
                altri.append(box);
            }
        }
        let attesa = null;
        new MutationObserver(muta => {
            if (muta.every(m => [...m.addedNodes, ...m.removedNodes].every(n => n.nodeType !== 1 || n.classList.contains(ZONA)))) return;
            clearTimeout(attesa);
            attesa = setTimeout(disponi, 120);
        }).observe(document.body, { childList: true, subtree: true });
        costruisciBozza();
        aggiornaStato();
        montaDialogoDocente(pannello, c.id, commenti);      // [CLAUDE 2026-12-19]
        disponi();
        ripristino.then(dati => {
            mostraEsitiRadio(dati);
            disponi();
        });
        // Le pagine che ricostruiscono le risposte dopo il caricamento: un secondo giro.
        setTimeout(disponi, 1500);
    }

    function montaCorrezioneAssistita(pannello, v, id, sezioni, nota, aggiorna) {
        const controlli = el('div', ZONA);
        const guida = el('p', null, 'OpenAI riceve il caso, la rubrica e le cinque risposte. Prima di generare, controlla che le risposte non contengano dati identificativi.');
        const genera = el('button', null, 'Genera proposta con OpenAI');
        genera.type = 'button';
        const applica = el('button', null, 'Usa la proposta nella bozza');
        applica.type = 'button';
        applica.hidden = true;
        const link = el('a', null, 'Leggi la rubrica');
        link.href = new URL('../' + v.rubrica + '#rubrica', BASE).href;
        link.target = '_blank';
        link.rel = 'noopener';
        const stato = el('p');
        stato.setAttribute('role', 'status');
        const azioni = el('div', 'mo-corr-azioni');
        azioni.append(genera, link, applica);
        controlli.append(guida, azioni, stato);
        pannello.insertBefore(controlli, pannello.querySelector('.mo-corr-sezioni'));

        let proposta;
        function applicaProposta() {
            if (!proposta) return;
            for (const { s, punti, comm } of sezioni) {
                const c = proposta.criteri.get(s.id);
                punti.value = String(c.punti);
                comm.value = c.commento;
            }
            nota.value = proposta.nota;
            proposta = null;
            applica.hidden = true;
            aggiorna();
            stato.textContent = 'Proposta inserita nella bozza. Puoi modificare punteggi, commenti e voto prima di pubblicare.';
        }

        applica.addEventListener('click', applicaProposta);
        genera.addEventListener('click', async () => {
            genera.disabled = true;
            applica.hidden = true;
            proposta = null;
            stato.textContent = 'Generazione della proposta in corso…';
            try {
                const dati = await window.MODocente.chiamaFunzione(v.funzioneCorrezione, { p_id: id });
                const criteri = Array.isArray(dati?.criteri) ? new Map(dati.criteri.map(c => [c.id, c])) : new Map();
                if (criteri.size !== sezioni.length || typeof dati?.nota !== 'string' || !sezioni.every(({ s }) => {
                    const c = criteri.get(s.id);
                    return c && Number.isInteger(c.punti) && c.punti >= 0 && c.punti <= s.max && typeof c.commento === 'string';
                })) throw new Error('La proposta è incompleta. Riprova.');
                proposta = { criteri, nota: dati.nota };
                if (nota.value.trim() || sezioni.some(({ punti, comm }) => punti.value.trim() || comm.value.trim())) {
                    applica.hidden = false;
                    stato.textContent = 'Proposta pronta. «Usa la proposta nella bozza» sostituisce i punteggi e i commenti della bozza corrente.';
                } else {
                    applicaProposta();
                }
            } catch (errore) {
                stato.textContent = window.MODocente.messaggioErrore(errore);
            } finally {
                genera.disabled = false;
            }
        });
    }

    // ================================================================
    // ALUNNO
    // ================================================================
    // Accesso con classe e codice (senza area «I miei lavori»): correzione visibile di quel codice su questa pagina.
    async function correzioneDaCodice() {
        let codice = '';
        try { codice = (localStorage.getItem('mo:code') || sessionStorage.getItem('mo:code') || '').trim(); } catch { }
        if (!codice) return null;
        const v = await verificaDellaPagina();
        if (!v) return null;
        // Qualche pagina salva con il suo page-id e non con il percorso: sta fra gli «alias» della configurazione.
        const percorsi = [...new Set([percorsoPagina(), ...(v.alias || []).map(p => '/' + String(p).replace(/^\//, ''))])];
        for (const percorso of percorsi) {
            for (const c of [...new Set([codice.toLowerCase(), codice])]) {
                try {
                    const dati = await rpcPubblica('progress_correzione', { p_student_code: c, p_page_path: percorso });
                    if (dati && typeof dati === 'object') return { dati, v, canale: canaleCodice(c, percorso) };
                } catch { }
            }
        }
        return null;
    }

    const RPC = 'https://ruplzgcnheddmqqdephp.supabase.co/rest/v1/rpc/';
    const CHIAVE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ1cGx6Z2NuaGVkZG1xcWRlcGhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxMTYyMjksImV4cCI6MjA3NTY5MjIyOX0.tOLIkgi5yTt61_0rMlXUqxnbil4DLD7kBaqZBVAv1CI';
    async function rpcPubblica(nome, corpo) {
        const r = await fetch(RPC + nome, { method: 'POST', cache: 'no-store',
            headers: { apikey: CHIAVE_ANON, Authorization: `Bearer ${CHIAVE_ANON}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(corpo) });
        const t = await r.text();
        let dati = null;
        try { dati = t ? JSON.parse(t) : null; } catch { dati = null; }
        if (!r.ok) {
            const e = new Error((dati && dati.message) || `HTTP ${r.status}`);
            e.hint = dati && dati.hint;
            throw e;
        }
        return dati;
    }

    // ---------- dialogo sulla correzione [CLAUDE 2026-12-19] ----------
    // L'alunno commenta o chiede una spiegazione su ogni commento e sul commento finale (campo «_nota»).
    // Risponde subito il correttore automatico; il docente legge e risponde dall'Area docente o da qui.
    function canaleCodice(codice, percorso) {
        return {
            carica: () => rpcPubblica('progress_dialogo', { p_student_code: codice, p_page_path: percorso }),
            scrivi: (campo, testo) => rpcPubblica('progress_dialogo_scrivi',
                { p_student_code: codice, p_page_path: percorso, p_campo: campo, p_testo: testo })
        };
    }
    function canaleArea(modulo, id) {
        const A = modulo && modulo.AreaAlunni;
        if (!A || typeof A.dialogo !== 'function') return null;
        return { carica: () => A.dialogo(id), scrivi: (campo, testo) => A.dialogoScrivi(id, campo, testo) };
    }
    function quando(t) {
        try { return new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
        catch { return ''; }
    }
    const CHI_ALUNNO = { alunno: 'Tu', correttore: 'Risposta automatica del correttore · il professore leggerà anche lui', docente: 'Il professore' };
    const CHI_DOCENTE = { alunno: 'Alunno', correttore: 'Correttore automatico', docente: 'Tu (docente)' };
    function elencoMessaggi(lista, chi) {
        const box = el('div', `mo-dialogo-lista ${ZONA}`);
        for (const m of lista) {
            const r = el('div', `mo-dialogo-msg ${ZONA}`);
            r.dataset.autore = m.autore;
            r.append(el('span', `mo-dialogo-chi ${ZONA}`, `${chi[m.autore] || m.autore} · ${quando(m.creato_il)}`), el('p', ZONA, m.testo));
            box.append(r);
        }
        return box;
    }
    function statoDialogo(canale) {
        const stato = { messaggi: [], canale, viste: new Set(), giri: 0, timer: null };
        stato.ridisegna = () => stato.viste.forEach(f => f());
        stato.carica = async () => {
            try {
                const l = await canale.carica();
                if (Array.isArray(l)) { stato.messaggi = l; stato.ridisegna(); }
            } catch { }
        };
        // Dopo un invio controlla la risposta ogni minuto, per un quarto d'ora al massimo.
        stato.attendi = () => {
            stato.giri = 15;
            if (stato.timer) return;
            stato.timer = setInterval(async () => {
                if (document.hidden) return;
                await stato.carica();
                const ultimo = stato.messaggi[stato.messaggi.length - 1];
                if (--stato.giri <= 0 || (ultimo && ultimo.autore !== 'alunno')) { clearInterval(stato.timer); stato.timer = null; }
            }, 60000);
        };
        return stato;
    }
    function montaDialogoAlunno(box, campo, stato) {
        if (!stato || box.querySelector('.mo-dialogo')) return;
        const zona = el('div', `mo-dialogo ${ZONA}`);
        const lista = el('div', ZONA);
        const apri = el('button', `mo-dialogo-apri ${ZONA}`, '💬 Commenta o chiedi una spiegazione');
        apri.type = 'button';
        apri.setAttribute('aria-expanded', 'false');
        const form = el('div', `mo-dialogo-form ${ZONA}`);
        form.hidden = true;
        const t = el('textarea', ZONA);
        t.rows = 3;
        t.maxLength = 1000;
        t.placeholder = 'Scrivi qui il tuo commento o la tua domanda su questa correzione.';
        t.setAttribute('aria-label', 'Il tuo commento o la tua domanda su questa correzione');
        const invia = el('button', `mo-dialogo-invia ${ZONA}`, 'Invia');
        invia.type = 'button';
        const esito = el('p', `mo-dialogo-esito ${ZONA}`);
        esito.setAttribute('role', 'status');
        form.append(t, invia);
        zona.append(lista, apri, form, esito);
        const disegna = () => {
            if (!zona.isConnected && box.isConnected) return;
            const miei = stato.messaggi.filter(m => m.campo === campo);
            lista.replaceChildren(miei.length ? elencoMessaggi(miei, CHI_ALUNNO) : '');
            apri.textContent = miei.length ? '💬 Scrivi ancora' : '💬 Commenta o chiedi una spiegazione';
        };
        stato.viste.add(disegna);
        disegna();
        apri.addEventListener('click', () => {
            form.hidden = !form.hidden;
            apri.setAttribute('aria-expanded', String(!form.hidden));
            if (!form.hidden) t.focus();
        });
        invia.addEventListener('click', async () => {
            const testo = t.value.trim();
            if (testo.length < 2) { esito.textContent = 'Scrivi almeno qualche parola.'; return; }
            invia.disabled = true;
            esito.textContent = 'Invio in corso…';
            try {
                const l = await stato.canale.scrivi(campo, testo);
                if (Array.isArray(l)) stato.messaggi = l;
                t.value = '';
                form.hidden = true;
                apri.setAttribute('aria-expanded', 'false');
                esito.textContent = 'Messaggio inviato. Il correttore automatico ti risponde a breve e il professore leggerà il tuo messaggio.';
                stato.ridisegna();
                stato.attendi();
            } catch (e) {
                esito.textContent = /limite/.test(String(e && e.hint))
                    ? 'Oggi hai già scritto molti messaggi su questo lavoro: riprova domani o parlane in classe.'
                    : 'Non sono riuscito a inviare il messaggio: controlla la connessione e riprova.';
            } finally {
                invia.disabled = false;
            }
        });
        box.append(zona);
    }

    // Sezione del docente nella pagina di correzione: tutti i messaggi dell'alunno su questo lavoro.
    async function montaDialogoDocente(pannello, id, commenti) {
        let lista = null;
        try { lista = await window.MODocente.chiama('docente_dialogo', { p_id: id }); } catch { return; }
        if (!Array.isArray(lista) || !lista.length) return;
        const sez = el('section', `mo-dialogo-docente ${ZONA}`);
        sez.append(el('h3', null, 'Commenti e domande dell’alunno su questa correzione'));
        for (const campo of [...new Set(lista.map(m => m.campo))]) {
            const blocco = el('div', `mo-corr-box ${ZONA}`);
            const et = campo === '_nota' ? 'Commento finale' : ((commenti.get(campo) || {}).etichetta || campo);
            blocco.append(el('p', 'mo-corr-domanda', et));
            const vista = el('div', ZONA);
            const disegna = l => vista.replaceChildren(elencoMessaggi(l.filter(m => m.campo === campo), CHI_DOCENTE));
            disegna(lista);
            const t = el('textarea', ZONA);
            t.rows = 2;
            t.placeholder = 'Rispondi all’alunno (lo vede subito)';
            t.setAttribute('aria-label', `Risposta all’alunno: ${et}`);
            const rispondi = el('button', `mo-corr-primario ${ZONA}`, 'Rispondi');
            rispondi.type = 'button';
            const letto = el('button', ZONA, 'Segna come letto');
            letto.type = 'button';
            const esito = el('span', ZONA);
            esito.setAttribute('role', 'status');
            const az = el('div', `mo-corr-azioni ${ZONA}`);
            az.append(rispondi, letto, esito);
            blocco.append(vista, t, az);
            rispondi.addEventListener('click', async () => {
                const testo = t.value.trim();
                if (!testo) { t.focus(); return; }
                rispondi.disabled = true;
                try {
                    const l = await window.MODocente.chiama('docente_dialogo_rispondi', { p_id: id, p_campo: campo, p_testo: testo, p_autore: 'docente' });
                    t.value = '';
                    if (Array.isArray(l)) disegna(l);
                    esito.textContent = 'Risposta inviata: l’alunno la vede subito.';
                } catch { esito.textContent = 'Invio non riuscito: riprova.'; }
                finally { rispondi.disabled = false; }
            });
            letto.addEventListener('click', async () => {
                try {
                    await window.MODocente.chiama('docente_dialogo_letto', { p_id: id, p_campo: campo });
                    esito.textContent = 'Segnato come letto.';
                } catch { esito.textContent = 'Non riuscito: riprova.'; }
            });
            sez.append(blocco);
        }
        const azioni = pannello.querySelector(':scope > .mo-corr-azioni');
        pannello.insertBefore(sez, azioni || null);
    }

    function avviaAlunno() {
        let caricato = null;
        window.addEventListener('mo:progress-restored', async () => {
            if (caricato) return;
            if (window.MO_PROGRESS_CONFIG?.requireAreaAlunni) return;
            const trovata = await correzioneDaCodice();
            if (!trovata || caricato) return;
            caricato = 'codice';
            mostraAlunno(trovata.dati, trovata.v, await ripristino, trovata.canale);
        }, { once: true });
        window.addEventListener('mo:area-alunni', async e => {
            const d = e.detail;
            if (!d || !d.id || caricato === d.id || caricato === 'codice') return;
            caricato = d.id;
            const v = await verificaDellaPagina();
            if (!v) return;
            let correzione = null, canale = null;
            try {
                const modulo = await import(new URL('alunni-sessione.js?v=20261219dialogo', BASE).href);
                correzione = await modulo.AreaAlunni.correzione(d.id);
                canale = canaleArea(modulo, d.id);
            } catch { correzione = null; }
            if (!correzione || typeof correzione !== 'object') return;
            if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
            const dati = await ripristino;
            if (caricato === d.id) mostraAlunno(correzione, v, dati, canale);
        });
    }

    // Regola del titolare (23/11/2026): una risposta già corretta non si modifica più; le domande
    // senza risposta restano scrivibili.
    function bloccaSeRisposta(gruppo) {
        const campi = gruppo.filter(n => /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName));
        const data = campi.some(n => (n.type === 'checkbox' || n.type === 'radio') ? n.checked : String(n.value || '').trim() !== '');
        if (!data) return;
        campi.forEach(n => {
            n.classList.add('mo-corr-campo-bloccato');
            if (n.tagName === 'SELECT' || n.type === 'radio' || n.type === 'checkbox') n.disabled = true;
            else if (n.type !== 'hidden' && n.type !== 'button' && n.type !== 'submit') n.readOnly = true;
        });
    }

    function mostraAlunno(c, v, dati, canale) {
        stile();
        sbloccaPagina();
        document.body.setAttribute('data-mo-correzione', 'alunno');
        const compito = c.tipo === 'compito';
        const dialogo = canale && (c.nota || (c.commenti || []).length) ? statoDialogo(canale) : null;
        const pannello = el('section', `mo-corr-pannello ${ZONA}`);
        pannello.setAttribute('aria-label', 'Correzione del docente');
        pannello.append(el('h2', null, compito ? 'Il tuo lavoro corretto' : 'La tua verifica corretta'));
        if (compito && c.voto) {
            const voto = el('div', 'mo-corr-voto');
            voto.append(el('span', null, 'Voto'), el('strong', null, c.voto));
            pannello.append(voto);
        }
        if (!compito) {
            const voto = el('div', 'mo-corr-voto');
            voto.append(el('span', null, 'Voto'), el('strong', null, c.voto || '—'));
            const somma = (c.sezioni || []).reduce((t, x) => t + (Number(x.punti) || 0), 0);
            const totale = (c.sezioni || []).length ? somma : c.totale;
            if (c.max) voto.append(el('span', null, `Punti ${String(totale ?? '—').replace('.', ',')} su ${c.max}`));
            pannello.append(voto);
        }
        if (c.nota) {
            const n = el('div', 'mo-corr-box');
            n.append(el('strong', null, 'Commento del docente'), el('p', null, c.nota));
            pannello.append(n);
            if (dialogo) montaDialogoAlunno(n, '_nota', dialogo);
        }
        if ((c.sezioni || []).length) {
            const g = el('div', 'mo-corr-sezioni');
            c.sezioni.forEach(s => {
                const b = el('div', 'mo-corr-sezione');
                b.append(el('p', 'mo-corr-domanda', `${s.titolo}: ${s.punti === null || s.punti === undefined ? '—' : String(s.punti).replace('.', ',')} su ${s.max}`));
                if (s.commento) b.append(el('p', null, s.commento));
                g.append(b);
            });
            pannello.append(g);
        }
        const commenti = (c.commenti || []).filter(k => pulisci(k.commento));
        const piatti = new Map(campiPiatti(dati, v));
        if (dialogo) pannello.append(el('p', null, 'Se un commento non ti è chiaro o vuoi dire la tua, usa «Commenta o chiedi una spiegazione» sotto il commento.'));
        if (commenti.length) pannello.append(el('p', null, 'Trovi i commenti del docente nei riquadri rosa sotto le tue risposte.'));
        const altri = el('div', 'mo-corr-altri');
        pannello.append(altri);
        (document.querySelector('main') || document.body).prepend(pannello);

        const riquadri = new Map();
        let ultimiAltri = null;
        function disponi() {
            for (const k of commenti) {
                const esistente = riquadri.get(k.campo);
                if (esistente && esistente.isConnected) continue;
                const gruppo = elementiDelCampo(k.campo, v);
                if (!gruppo.length) continue;
                const box = el('div', `mo-corr-box ${ZONA}`);
                box.append(el('strong', null, 'Commento del docente'));
                if (!gruppo.some(campoModulo) && k.etichetta) box.append(el('p', 'mo-corr-domanda', k.etichetta));
                box.append(el('p', null, k.commento));
                if (dialogo) montaDialogoAlunno(box, k.campo, dialogo);
                inserisci(gruppo, box);
                riquadri.set(k.campo, box);
                bloccaSeRisposta(gruppo);
            }
            const fuori = commenti.filter(k => !(riquadri.get(k.campo) && riquadri.get(k.campo).isConnected));
            const firma = fuori.map(k => k.campo).join('|');
            if (firma === ultimiAltri) return;
            ultimiAltri = firma;
            altri.replaceChildren();
            if (!fuori.length) return;
            altri.append(el('h3', null, 'Altri commenti'));
            for (const k of fuori) {
                const b = el('div', 'mo-corr-box');
                b.append(el('p', 'mo-corr-domanda', k.etichetta || ''));
                const risposta = piatti.has(k.campo) ? testoRisposta(piatti.get(k.campo)) : k.risposta;
                if (risposta) b.append(el('p', null, `La tua risposta: ${risposta}`));
                b.append(el('strong', null, 'Commento del docente'), el('p', null, k.commento));
                if (dialogo) montaDialogoAlunno(b, k.campo, dialogo);
                altri.append(b);
            }
        }
        let attesa = null;
        new MutationObserver(muta => {
            if (muta.every(m => [...m.addedNodes, ...m.removedNodes].every(n => n.nodeType !== 1 || n.classList.contains(ZONA)))) return;
            clearTimeout(attesa);
            attesa = setTimeout(disponi, 120);
        }).observe(document.body, { childList: true, subtree: true });
        disponi();
        mostraEsitiRadio(dati, new Set(commenti.map(k => k.campo)));
        if (dialogo) dialogo.carica();
        window.dispatchEvent(new CustomEvent('mo:correzione-applicata', { detail: { modo: 'alunno', commenti } }));
        setTimeout(disponi, 1500);
    }
})();
