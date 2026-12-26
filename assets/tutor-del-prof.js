import { AreaAlunni } from './alunni-sessione.js?v=20261219dialogo';
const widget = document.createElement('aside');
widget.className = 'tutor-prof';
widget.dataset.modo = 'ospite';
widget.setAttribute('aria-label', 'Assistente del Prof.');
widget.innerHTML = `
  <section class="tp-panel" id="tp-panel" aria-labelledby="tp-titolo" hidden>
    <header class="tp-header">
      <span class="tp-icona" aria-hidden="true">✦</span>
      <h2 id="tp-titolo">Assistente del Prof.</h2>
      <button class="tp-comando" type="button" data-nuova aria-label="Nuova conversazione" title="Nuova conversazione" hidden>↺</button>
      <button class="tp-comando" type="button" data-sposta aria-label="Sposta l’assistente a sinistra" title="Sposta l’assistente">⇆</button>
      <button class="tp-comando" type="button" data-chiudi aria-label="Chiudi l’assistente">×</button>
    </header>
    <div class="tp-ospite">
      <p>Ciao! Sono l’assistente del sito: ti aiuto a trovare i materiali, a capire le pagine e a sapere che cosa fare.</p>
      <p>Per scrivermi entra con la tua classe e il tuo codice. Se è la prima volta, scegli «Accedi solo all’assistente».</p>
      <a class="tp-entra" href="#">Entra per usare l’assistente</a>
    </div>
    <div class="tp-messaggi" role="log" aria-label="Conversazione" aria-live="polite">

    </div>
    <button class="tp-in-fondo" type="button" hidden>↓ Ultimo messaggio</button>
    <div class="tp-scelte" aria-label="Domande suggerite">
      <button type="button" data-domanda="Come trovo e riprendo un’attività?">Come uso il sito?</button>
      <button type="button" data-domanda="Cosa devo fare qui?">Cosa devo fare qui?</button>
      <button type="button" data-domanda="Mi spieghi l’argomento di questa pagina?">Spiegami la pagina</button>
    </div>
    <p class="tp-stato" role="status" hidden></p>
    <p class="tp-riservatezza" id="tp-riservatezza">Evita nomi, codici e altri dati personali.
      <button class="tp-esci" type="button" data-esci hidden>Esci dall’assistente</button>
    </p>
    <form class="tp-form">
      <textarea rows="1" aria-label="Scrivi all’Assistente del Prof." aria-describedby="tp-riservatezza tp-tasti" placeholder="Scrivi una domanda" maxlength="400" autocomplete="off" enterkeyhint="send" required></textarea>
      <button type="submit" class="tp-invia" aria-label="Invia la domanda"><span aria-hidden="true">➤</span><span class="tp-invia-testo">Invia</span></button>
      <span class="tp-tasti" id="tp-tasti">Invio per mandare, Maiuscole+Invio per andare a capo.</span>
    </form>
  </section>
  <button class="tp-apri" type="button" aria-expanded="false" aria-controls="tp-panel">
    <span class="tp-icona" aria-hidden="true">✦</span><span class="tp-apri-testo">Assistente del Prof.</span>
  </button>`;
document.body.append(widget);

const panel = widget.querySelector('.tp-panel');
const toggle = widget.querySelector('.tp-apri');
const messaggi = widget.querySelector('.tp-messaggi');
const sposta = widget.querySelector('[data-sposta]');
const stato = widget.querySelector('.tp-stato');
const form = widget.querySelector('.tp-form');
const input = form.elements[0];
const invia = form.querySelector('button');
const scelte = widget.querySelector('.tp-scelte');
const esci = widget.querySelector('[data-esci]');
const nuova = widget.querySelector('[data-nuova]');
const inFondo = widget.querySelector('.tp-in-fondo');
const cronologia = [];
const entraOspite = widget.querySelector('.tp-entra');
const pannelloOspite = widget.querySelector('.tp-ospite');
const soloAlunni = [messaggi, scelte, widget.querySelector('.tp-riservatezza'), form];
const accessoInPagina = document.querySelector('#aa-form');
entraOspite.href = accessoInPagina ? '#aa-form' : new URL('../area_alunni.html', import.meta.url).pathname;
entraOspite.addEventListener('click', evento => {
    if (!accessoInPagina) return;
    evento.preventDefault();
    apri(false);
    accessoInPagina.scrollIntoView({ block: 'center' });
    accessoInPagina.querySelector('#aa-classe-input')?.focus({ preventScroll: true });
});

// Senza accesso il pulsante resta visibile e il pannello invita a entrare; le domande partono solo con la sessione.
function impostaModo(alunno) {
    widget.dataset.modo = alunno ? 'alunno' : 'ospite';
    pannelloOspite.hidden = alunno;
    for (const parte of soloAlunni) parte.hidden = !alunno;
    nuova.hidden = !alunno;
    if (!alunno) { esci.hidden = true; stato.hidden = true; }
}
impostaModo(false);

try {
    if (localStorage.getItem('mo:tutor-lato') === 'sinistra') widget.dataset.lato = 'sinistra';
} catch { }

let controlloSessione = 0;
let attivita = null;
let tentativi = 0;

// La conversazione e il pannello aperto seguono l'alunno da una pagina all'altra della stessa scheda.
// Restano solo in sessionStorage e spariscono all'uscita (AreaAlunni.esci li cancella con le bozze).
const CONVERSAZIONE = 'mo:tutor-conversazione';
const MAX_MESSAGGI = 30;
function leggiConversazione() {
    try {
        const c = JSON.parse(sessionStorage.getItem(CONVERSAZIONE) || 'null');
        if (c && Array.isArray(c.messaggi) && Array.isArray(c.cronologia)) return c;
    } catch { }
    return null;
}
function salvaConversazione(cambia) {
    try {
        const c = leggiConversazione() || { messaggi: [], cronologia: [], aperto: false };
        cambia(c);
        c.messaggi = c.messaggi.slice(-MAX_MESSAGGI);
        c.cronologia = c.cronologia.slice(-2);
        sessionStorage.setItem(CONVERSAZIONE, JSON.stringify(c));
    } catch { }
}
// L'assistente parla di «questa pagina»: ogni messaggio ricorda la sua, così in un'altra non trae in inganno.
const PAGINA = location.pathname;
const TITOLO = (document.title.split(' · ')[0] || document.querySelector('h1')?.textContent || 'questa pagina').trim().slice(0, 120);
function cambioPagina(titolo) {
    const riga = document.createElement('p');
    riga.className = 'tp-cambio';
    riga.textContent = titolo;
    messaggi.append(riga);
}
function mostraConversazione() {
    const c = leggiConversazione();
    messaggi.replaceChildren();
    cronologia.length = 0;
    if (!c || !c.messaggi.length) {
        messaggio('tutor', 'Ti aiuto a muoverti nel sito e a capire i materiali.');
        return;
    }
    let precedente = null;
    for (const m of c.messaggi) {
        const pagina = m.pagina || '';
        if (pagina !== PAGINA && pagina !== precedente) cambioPagina(m.titolo ? `Nella pagina «${m.titolo}»` : 'In un’altra pagina');
        else if (pagina === PAGINA && precedente !== null && pagina !== precedente) cambioPagina('In questa pagina');
        precedente = pagina;
        const fonti = (m.fonti || []).map(f => pagina === PAGINA || !m.titolo ? f
            : { ...f, titolo: String(f.titolo || '').replace(/^Questa pagina/, m.titolo) });
        messaggio(m.tipo, m.testo, fonti, false);
    }
    if (precedente !== PAGINA) cambioPagina(`Ora sei in «${TITOLO}»`);
    // Le domande fatte in un'altra pagina non accompagnano quelle di questa.
    cronologia.push(...c.cronologia.filter(v => v?.pagina === PAGINA).map(v => v.domanda));
    if (c.aperto) apri(true, false);
}

async function verificaSessione() {
    const controllo = ++controlloSessione;
    try {
        const esito = await AreaAlunni.messaggioTutorSito({ operazione: 'stato' }, AbortSignal.timeout(8000));
        if (controllo !== controlloSessione) return false;
        if (esito.stato === 401 || (esito.stato === 200 && !esito.dati.attivo)) {
            nascondiPerSessione();
            return false;
        }
        if (esito.stato !== 200) throw new Error('indisponibile');
        tentativi = 0;
        if (widget.dataset.modo !== 'alunno') {
            impostaModo(true);
            mostraConversazione();
        }
        esci.hidden = !esito.dati.solo_tutor;
        document.documentElement.classList.add('tutor-prof-attivo');
        return true;
    } catch {
        // Rete o servizio momentaneamente assenti: l'alunno resta dentro e si riprova fra poco.
        if (controllo === controlloSessione && tentativi < 3) {
            tentativi++;
            setTimeout(verificaSessione, 4000 * tentativi);
        }
        return widget.dataset.modo === 'alunno';
    }
}

function nascondiPerSessione() {
    controlloSessione++;
    attivita?.abort();
    if (widget.dataset.modo === 'alunno') {
        panel.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
    }
    impostaModo(false);
    messaggi.replaceChildren();
    cronologia.length = 0;
    input.value = '';
    try { sessionStorage.removeItem(CONVERSAZIONE); } catch { }
    document.documentElement.classList.remove('tutor-prof-attivo');
}

window.addEventListener('mo:alunno-sessione-aggiornata', async () => {
    if (await verificaSessione()) mostraConversazione();
});
window.addEventListener('mo:alunno-sessione-scaduta', nascondiPerSessione);
window.addEventListener('pageshow', verificaSessione);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) verificaSessione();
});
verificaSessione();

esci.addEventListener('click', async () => {
    try {
        await AreaAlunni.messaggioTutorSito({ operazione: 'esci' }, AbortSignal.timeout(8000));
        nascondiPerSessione();
    } catch {
        messaggio('tutor', 'Non sono riuscito a chiudere l’accesso. Riprova.');
    }
});

const accesso = document.querySelector('#aa-form');
if (accesso) {
    const accessoria = document.createElement('div');
    accessoria.className = 'tp-accesso';
    accessoria.innerHTML = `
      <button class="aa-esci" type="button" data-entra>Accedi solo all’assistente</button>
      <input type="text" name="sito_web" autocomplete="off" tabindex="-1" hidden>
      <p class="aa-nota" role="status">Se non hai ancora lavori salvati, puoi usare classe e codice per entrare nell’assistente.</p>`;
    accesso.append(accessoria);
    const entra = accessoria.querySelector('[data-entra]');
    const avviso = accessoria.querySelector('p');
    entra.addEventListener('click', async () => {
        entra.disabled = true;
        try {
            const esito = await AreaAlunni.messaggioTutorSito({
                operazione: 'accesso_tutor',
                classe: accesso.querySelector('#aa-classe-input').value,
                codice: accesso.querySelector('#aa-codice').value,
                sito_web: accessoria.querySelector('input').value,
            }, AbortSignal.timeout(8500));
            if (esito.dati.motivo === 'formato') {
                avviso.textContent = 'Usa una classe come 5SA e il tuo codice di almeno due caratteri.';
            } else if (esito.stato === 200 && await verificaSessione()) {
                avviso.textContent = 'Accesso all’assistente attivo.';
                apri(true);
            } else {
                avviso.textContent = 'Accesso all’assistente momentaneamente indisponibile. Riprova tra poco.';
            }
        } catch {
            avviso.textContent = 'Accesso all’assistente momentaneamente indisponibile. Riprova tra poco.';
        } finally {
            entra.disabled = false;
        }
    });
}

function spostaSul(lato) {
    widget.dataset.lato = lato;
    try { localStorage.setItem('mo:tutor-lato', lato); } catch { }
    const prossimo = lato === 'sinistra' ? 'destra' : 'sinistra';
    sposta.setAttribute('aria-label', 'Sposta l’assistente a ' + prossimo);
}
spostaSul(widget.dataset.lato || 'destra');

function apri(mostra, fuoco = true) {
    panel.hidden = !mostra;
    widget.classList.toggle('tp-aperto', mostra);
    toggle.setAttribute('aria-expanded', String(mostra));
    if (mostra) { adattaAlloSchermo(); scorriInFondo(); }
    if (widget.dataset.modo === 'alunno') salvaConversazione(c => { c.aperto = mostra; });
    if (!fuoco) return;
    if (mostra) (widget.dataset.modo === 'alunno' ? input : entraOspite).focus({ preventScroll: true });
    else toggle.focus({ preventScroll: true });
}

let inizioX = null;
let trascinato = false;
toggle.addEventListener('pointerdown', evento => {
    inizioX = evento.isPrimary && evento.button === 0 ? evento.clientX : null;
    trascinato = false;
    if (inizioX !== null) toggle.setPointerCapture(evento.pointerId);
});
toggle.addEventListener('pointerup', evento => {
    if (inizioX !== null && Math.abs(evento.clientX - inizioX) > 24) {
        trascinato = true;
        spostaSul(evento.clientX < innerWidth / 2 ? 'sinistra' : 'destra');
    }
    inizioX = null;
});
toggle.addEventListener('pointercancel', () => { inizioX = null; });
toggle.addEventListener('click', evento => {
    if (trascinato && evento.detail > 0) { trascinato = false; return; }
    apri(panel.hidden);
});
widget.querySelector('[data-chiudi]').addEventListener('click', () => apri(false));
sposta.addEventListener('click', () => spostaSul(widget.dataset.lato === 'sinistra' ? 'destra' : 'sinistra'));
widget.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && !panel.hidden) {
        evento.preventDefault();
        apri(false);
    }
});
scelte.addEventListener('click', evento => {
    const domanda = evento.target.closest('button')?.dataset.domanda;
    if (!domanda || invia.disabled) return;
    input.value = domanda;
    form.requestSubmit();
});

// Solo l'id della parte di pagina che l'alunno sta guardando: nessun testo, campo o salvataggio.
const ID_SEZIONE = /^[A-Za-z][A-Za-z0-9_:-]{0,63}$/;
const STRUTTURALI = 'h1[id], h2[id], h3[id], h4[id], section[id], article[id], fieldset[id], figure[id], '
    + 'details[id], p[id], li[id], .mat-gruppo[id]';
function sezioneCorrente() {
    // I riquadri di servizio (obiettivi, avvisi: id «mo-…») non sono la parte su cui l'alunno sta lavorando.
    const visibile = el => !widget.contains(el) && !el.closest('[id^="mo-"]') && el.getClientRects().length > 0;
    const ancora = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } })();
    if (ID_SEZIONE.test(ancora)) {
        const el = document.getElementById(ancora);
        const r = el && visibile(el) ? el.getBoundingClientRect() : null;
        if (r && r.top < innerHeight && r.bottom > 0) return ancora;
    }
    let scelto = null;
    for (const el of document.querySelectorAll(STRUTTURALI)) {
        if (ID_SEZIONE.test(el.id) && visibile(el) && el.getBoundingClientRect().top <= innerHeight * 0.4) scelto = el.id;
    }
    return scelto;
}

const DOCUMENTI = { pdf: 'PDF', docx: 'Word', pptx: 'slide' };
const FONTE = /^\/(?!\/)[^?#]+\.(html|pdf|docx|pptx)(#[A-Za-z][A-Za-z0-9_:=-]{0,63})?$/;

function messaggio(tipo, testo, fonti = [], salva = true) {
    const blocco = document.createElement('div');
    blocco.className = 'tp-' + tipo;
    if (tipo === 'tutor') blocco.append(...testoFormattato(testo));
    else {
        const paragrafo = document.createElement('p');
        paragrafo.textContent = testo;
        blocco.append(paragrafo);
    }
    for (const fonte of fonti) {
        const formato = typeof fonte.url === 'string' && fonte.url.match(FONTE);
        if (!formato) continue;
        const url = new URL(fonte.url, location.origin);
        if (url.origin !== location.origin) continue;
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = fonte.titolo + (DOCUMENTI[formato[1]] ? ` (${DOCUMENTI[formato[1]]})` : '');
        blocco.append(link);
    }
    const eraInFondo = vicinoAlFondo();
    messaggi.append(blocco);
    if (tipo === 'utente' || eraInFondo) scorriInFondo();
    else inFondo.hidden = false;
    if (salva && widget.dataset.modo === 'alunno') {
        const sicure = fonti.filter(f => typeof f.url === 'string' && FONTE.test(f.url))
            .map(f => ({ titolo: String(f.titolo || '').slice(0, 470), url: f.url }));
        salvaConversazione(c => { c.messaggi.push({ tipo, testo, fonti: sicure, pagina: PAGINA, titolo: TITOLO }); });
    }
    return blocco;
}

// Le risposte arrivano come testo semplice: si riconoscono solo **grassetto** ed elenchi a inizio riga.
// Tutto passa da textContent, quindi nessun HTML del modello entra nella pagina.
function testoFormattato(testo) {
    const parti = [];
    let elenco = null;
    const riga = (contenitore, t) => {
        const pezzi = String(t).split(/\*\*(.+?)\*\*/g);
        pezzi.forEach((pezzo, i) => {
            if (!pezzo) return;
            if (i % 2) { const b = document.createElement('strong'); b.textContent = pezzo; contenitore.append(b); }
            else contenitore.append(pezzo);
        });
        return contenitore;
    };
    for (const linea of String(testo).split('\n')) {
        const voce = linea.match(/^\s*(?:[-•*]|(\d+)[.)])\s+(.*)$/);
        if (voce) {
            const tag = voce[1] ? 'OL' : 'UL';
            if (!elenco || elenco.tagName !== tag) { elenco = document.createElement(tag); parti.push(elenco); }
            elenco.append(riga(document.createElement('li'), voce[2]));
            continue;
        }
        elenco = null;
        if (!linea.trim()) continue;
        parti.push(riga(document.createElement('p'), linea.trim()));
    }
    if (!parti.length) parti.push(riga(document.createElement('p'), testo));
    return parti;
}

function vicinoAlFondo() {
    return messaggi.scrollHeight - messaggi.scrollTop - messaggi.clientHeight < 48;
}
function scorriInFondo() {
    messaggi.scrollTop = messaggi.scrollHeight;
    inFondo.hidden = true;
}
messaggi.addEventListener('scroll', () => { if (vicinoAlFondo()) inFondo.hidden = true; }, { passive: true });
inFondo.addEventListener('click', () => { scorriInFondo(); input.focus({ preventScroll: true }); });

// Sul telefono il pannello aperto occupa lo schermo visibile: quando compare la tastiera si accorcia
// invece di finirle sotto (visualViewport), così il campo di scrittura resta sempre in vista.
function adattaAlloSchermo() {
    const vv = window.visualViewport;
    if (!vv) return;
    widget.style.setProperty('--tp-vv-h', Math.round(vv.height) + 'px');
    widget.style.setProperty('--tp-vv-top', Math.round(vv.offsetTop) + 'px');
}
window.visualViewport?.addEventListener('resize', () => { if (!panel.hidden) { adattaAlloSchermo(); if (document.activeElement === input) scorriInFondo(); } });
window.visualViewport?.addEventListener('scroll', () => { if (!panel.hidden) adattaAlloSchermo(); });

// Il campo cresce con il testo fino a sei righe; Invio manda, Maiuscole+Invio va a capo.
function adattaCampo() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 150) + 'px';
}
input.addEventListener('input', adattaCampo);
input.addEventListener('keydown', evento => {
    if (evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing) {
        evento.preventDefault();
        form.requestSubmit();
    }
});

nuova.addEventListener('click', () => {
    if (attivita) return;
    try { sessionStorage.removeItem(CONVERSAZIONE); } catch { }
    salvaConversazione(c => { c.aperto = !panel.hidden; });
    mostraConversazione();
    input.focus({ preventScroll: true });
});

function inScrittura() {
    const blocco = document.createElement('div');
    blocco.className = 'tp-tutor tp-scrive';
    blocco.setAttribute('aria-label', 'L’assistente sta scrivendo');
    blocco.innerHTML = '<span></span><span></span><span></span>';
    const eraInFondo = vicinoAlFondo();
    messaggi.append(blocco);
    if (eraInFondo) scorriInFondo();
    return blocco;
}

async function inviaDomanda(dati) {
    const segnale = AbortSignal.any([attivita.signal, AbortSignal.timeout(175000)]);
    const inizio = Date.now();
    async function invia(corpo) {
        const esito = await AreaAlunni.messaggioTutorSito(corpo, segnale);
        if (esito.stato === 401) throw new Error('sessione');
        if (esito.stato === 422) throw new Error('riformula');
        if (esito.stato !== 200 && esito.stato !== 202) throw new Error('indisponibile');
        return esito;
    }
    let esito = await invia(dati);
    while (esito.stato === 202 && esito.dati.ticket && !segnale.aborted) {
        if (Date.now() - inizio > 9000) stato.textContent = 'La domanda è in coda. Puoi lasciare aperto l’assistente.';
        await new Promise(resolve => setTimeout(resolve, 1250));
        esito = await invia({ ticket: esito.dati.ticket });
    }
    return esito.dati;
}

form.addEventListener('submit', async evento => {
    evento.preventDefault();
    const domanda = input.value.trim();
    if (!domanda || invia.disabled) return;
    attivita = new AbortController();
    invia.disabled = true;
    stato.hidden = false;
    stato.textContent = 'Sto cercando nei materiali…';
    // «Riprova» rimanda la stessa domanda senza ripeterla nella conversazione.
    if (form.dataset.riprova) delete form.dataset.riprova;
    else messaggio('utente', domanda);
    input.value = '';
    adattaCampo();
    const puntini = inScrittura();
    try {
        const richiesta = { domanda, pagina: location.pathname, cronologia: cronologia.slice(-2) };
        const sezione = sezioneCorrente();
        if (sezione) richiesta.sezione = sezione;
        const { risposta, fonti } = await inviaDomanda(richiesta);
        if (!risposta) throw new Error('indisponibile');
        messaggio('tutor', risposta, fonti);
        cronologia.push(domanda);
        if (cronologia.length > 2) cronologia.shift();
        salvaConversazione(c => { c.cronologia = cronologia.map(d => ({ domanda: d, pagina: PAGINA })); });
    } catch (errore) {
        if (errore.message === 'sessione' || attivita.signal.aborted) {
            nascondiPerSessione();
            return;
        }
        const avvisi = {
            riformula: 'Prova a riscrivere la domanda in una frase, con un solo collegamento se serve.',
            indisponibile: 'L’assistente è momentaneamente indisponibile. Riprova tra poco.',
        };
        const avviso = messaggio('tutor', avvisi[errore.message] || avvisi.indisponibile, [], false);
        avviso.classList.add('tp-errore');
        if (errore.message !== 'riformula') {
            const riprova = document.createElement('button');
            riprova.type = 'button';
            riprova.className = 'tp-riprova';
            riprova.textContent = 'Riprova';
            const domandaPersa = domanda;
            riprova.addEventListener('click', () => {
                if (invia.disabled) return;
                avviso.remove();
                input.value = domandaPersa;
                form.dataset.riprova = '1';
                form.requestSubmit();
            });
            avviso.append(riprova);
        } else {
            input.value = domanda;
            adattaCampo();
        }
    } finally {
        puntini.remove();
        attivita = null;
        stato.hidden = true;
        stato.textContent = '';
        invia.disabled = false;
        if (!panel.hidden && matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    }
});
