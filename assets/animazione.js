import { AreaAlunni } from './alunni-sessione.js?v=20261219dialogo';
import { Progress } from './progress.js?v=20261223codici';
import { consegnaProgressi } from './progress-global.js?v=20261223codici';

const $ = id => document.getElementById(id);
const form = $('lavoro');
const campi = [...form.querySelectorAll('[name]')];
const salva = form.querySelector('[data-save-progress]');
const invia = $('consegna');
const esito = $('esito');
const numero = $('ap_caso');
const docente = Boolean(window.MOCorrezioneDati);
let consegnato = false;
let inInvio = false;

function blocca() {
    campi.forEach(c => {
        if (c.tagName === 'SELECT') c.disabled = true;
        else c.readOnly = true;
    });
    salva.disabled = invia.disabled = true;
}

const righe = new Map();
let prenotazione = false;
let richiesta = 0;
let controllo;

function apriProgetto(lettura) {
    clearInterval(controllo);
    ++richiesta;
    const n = Number(numero.value);
    const scheda = $('caso-' + n);
    $('scheda').replaceChildren();
    $('scelta').hidden = Boolean(scheda) || lettura;
    $('progetto').hidden = !scheda;
    if (scheda) {
        $('scheda').append(scheda.content.cloneNode(true));
        return;
    }
    invia.disabled = salva.disabled = true;
    if (lettura) return;
    form.hidden = true;
    if (!righe.size) preparaElenco();
    disponibilita();
    controllo = setInterval(() => {
        if (!document.hidden && !$('scelta').hidden) disponibilita(null, true);
    }, 8000);
}

function preparaElenco() {
    const elenco = $('elenco');
    for (let n = 1; n <= 18; n++) {
        const caso = $('caso-' + n).content.firstElementChild.cloneNode(true);
        if ((n - 1) % 6 === 0) {
            const titolo = document.createElement('h3');
            titolo.textContent = ['Persone con disabilità','Persone anziane','Bambini'][(n - 1) / 6];
            elenco.append(titolo);
        }
        const riga = document.createElement('details');
        riga.className = 'non-stampare';
        const sommario = document.createElement('summary');
        const etichetta = document.createElement('span');
        etichetta.className = 'an-etichetta';
        const nome = String(n).padStart(2, '0') + ' · ' + caso.querySelector('h3').textContent;
        sommario.append(nome, etichetta);
        const pulsante = document.createElement('button');
        pulsante.type = 'button';
        pulsante.className = 'button';
        pulsante.textContent = 'Scegli il caso ' + n;
        pulsante.disabled = true;
        pulsante.addEventListener('click', () => {
            if (prenotazione || pulsante.disabled) return;
            if (confirm('Confermi «' + nome + '»? Il caso sarà riservato a te e non potrai cambiarlo.')) {
                disponibilita(n);
            }
        });
        riga.append(sommario, caso, pulsante);
        elenco.append(riga);
        righe.set(n, { riga, pulsante, etichetta });
    }
}

let inLettura = false;
async function disponibilita(n = null, silenziosa = false) {
    if (prenotazione || (inLettura && !n) || $('scelta').hidden) return;
    const id = ++richiesta;
    prenotazione = Boolean(n);
    inLettura = !n;
    $('aggiorna').disabled = true;
    const avviso = $('avviso-caso');
    if (!silenziosa) avviso.textContent = '';
    if (n) {
        for (const {pulsante} of righe.values()) pulsante.disabled = true;
        $('disponibili').textContent = 'Conferma in corso…';
    }
    try {
        const dati = await AreaAlunni.casiAnimazione(n);
        if (id !== richiesta) return;
        if (dati.mio) {
            // Si riapre la bozza creata nella stessa transazione della scelta.
            // La barra acquisisce così id e versione corretti prima di ogni modifica.
            clearInterval(controllo);
            location.replace(location.pathname);
            return;
        }
        const occupati = new Set(dati.occupati);
        for (const [k, {riga, pulsante, etichetta}] of righe) {
            const preso = occupati.has(k);
            riga.classList.toggle('occupato', preso);
            pulsante.hidden = pulsante.disabled = preso;
            const testo = preso ? 'Già scelto' : 'Libero';
            if (etichetta.textContent !== testo) etichetta.textContent = testo;
        }
        const liberi = 18 - occupati.size;
        const testo = !liberi ? 'Tutti i casi sono stati scelti. Avvisa il docente.' :
            liberi === 1 ? 'Un solo caso libero su 18' : liberi + ' casi liberi su 18';
        if ($('disponibili').textContent !== testo) $('disponibili').textContent = testo;
        if (n) {
            avviso.textContent = 'Il caso ' + n + ' è stato appena scelto. Apri un altro caso libero.';
            avviso.scrollIntoView({block:'center'});
        } else if (avviso.dataset.rete) avviso.textContent = '';
        delete avviso.dataset.rete;
    } catch {
        if (id !== richiesta) return;
        for (const {pulsante, etichetta} of righe.values()) {
            pulsante.disabled = true;
            etichetta.textContent = 'Da verificare';
        }
        $('disponibili').textContent = 'Disponibilità da verificare';
        avviso.dataset.rete = '1';
        avviso.textContent = (n ? 'Conferma non ricevuta. ' : '') +
            'Premi «Aggiorna» per verificare la scelta e riaprire l’eventuale bozza.';
    } finally {
        if (id === richiesta) {
            prenotazione = inLettura = false;
            $('aggiorna').disabled = false;
        }
    }
}

function riepiloga(box) {
    box.replaceChildren();
    if (numero) box.append($('scheda').cloneNode(true).firstElementChild);
    for (const c of campi) {
        if (c === numero) continue;
        const titolo = document.createElement('h3');
        titolo.textContent = c.labels[0].textContent;
        const testo = document.createElement('p');
        testo.textContent = c.value.trim() || 'Da completare';
        box.append(titolo, testo);
    }
}

if (numero) {
    $('aggiorna').addEventListener('click', () => disponibilita());
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !$('scelta').hidden) disponibilita();
    });
    $('anteprima').addEventListener('click', () => {
        const box = $('riepilogo');
        riepiloga(box);
        box.hidden = !box.hidden;
        $('anteprima').textContent = box.hidden ? 'Rileggi il progetto' : 'Chiudi il riepilogo';
        if (!box.hidden) box.focus();
    });
    form.addEventListener('input', () => {
        if (!$('riepilogo').hidden) riepiloga($('riepilogo'));
    });
    let chiudi;
    window.addEventListener('beforeprint', () => {
        if (form.hidden || $('progetto').hidden) return;
        chiudi = $('riepilogo').hidden;
        riepiloga($('riepilogo'));
        $('riepilogo').hidden = false;
        document.body.classList.add('stampa-progetto');
    });
    window.addEventListener('afterprint', () => {
        document.body.classList.remove('stampa-progetto');
        if (chiudi) $('riepilogo').hidden = true;
    });
}

$('presenta')?.addEventListener('click', () => {
    if (!completo()) return;
    riepiloga($('lim').querySelector('div'));
    $('lim').showModal();
});
$('chiudi')?.addEventListener('click', () => $('lim').close());

function completo() {
    const vuoto = campi.find(c => !c.value.trim());
    if (!vuoto) return true;
    esito.textContent = 'Completa le risposte prima di procedere.';
    vuoto.focus();
    return false;
}

// Al primo errore un indizio legato alla scelta; la risposta attesa arriva dopo due scelte sbagliate diverse.
const INDIZI = {
    "Ognuno racconta che cosa ha provato.": "Qui ciascuno parla di sé. Quale frase descrive una decisione presa insieme?",
    "A coppie ci si racconta un interesse.": "Così ci si conosce meglio. Ma che cosa decide il gruppo intero?",
    "Lo specchio": "Lo specchio ripete le parole dell’altro. Qui l’operatore ripete o chiede?",
    "Un rilancio di una proposta precedente": "Il rilancio riprende una domanda o una proposta già fatta. Qui ce n’è una prima?",
    "Di stimolazione": "Questa funzione richiama l’attenzione del gruppo. Qui la persona che cosa racconta?",
    "Di contatto sociale": "Questa funzione crea un legame con gli altri. Qui la persona parla degli altri o di come si sente?",
    "Le persone che restano fino alla fine": "Chi resta fino alla fine ha per forza scelto? Cerca il dato che parla della decisione.",
    "Le preferenze espresse in totale": "Una sola persona può esprimere tante preferenze. Che cosa devi contare?"
};
const sbagliate = new Map();

function correggi(q, rivela = docente || consegnato) {
    const c = q.querySelector('[name]');
    if (!c.value.trim()) { c.reportValidity(); c.focus(); return; }
    const box = q.querySelector('.riscontro');
    const attesa = box.dataset.risposta;
    const errore = attesa && c.value !== attesa;
    if (errore) sbagliate.set(c.name, (sbagliate.get(c.name) || new Set()).add(c.value));
    const indizio = errore && !rivela && sbagliate.get(c.name).size < 2 ? INDIZI[c.value] : '';
    box.querySelector('p').hidden = Boolean(indizio);
    box.querySelector('strong').textContent = indizio ? 'Non ancora. ' + indizio : !attesa ? 'Confronta il ragionamento' :
        c.value === attesa ? 'Corretto' : 'Rivedi la scelta. Risposta attesa · ' + attesa;
    box.hidden = false;
}
for (const q of form.querySelectorAll('.quesito')) {
    q.querySelector('.prova').addEventListener('click', () => correggi(q));
    q.querySelector('[name]').addEventListener('input', () => q.querySelector('.riscontro').hidden = true);
}

function mostraConsegna() {
    blocca();
    salva.hidden = invia.hidden = true;
    esito.textContent = 'Lavoro consegnato. Puoi rileggerlo in «I miei lavori».';
    for (const q of form.querySelectorAll('.quesito')) {
        q.querySelector('.prova').hidden = true;
        if (q.querySelector('[name]').value.trim()) correggi(q);
    }
}

window.addEventListener('mo:progress-restored', ({ detail }) => {
    const stato = Progress.statoProtetto();
    const accesso = $('accesso');
    const pronto = docente ? Boolean(detail.data) : ['nuovo','in_corso','archivio'].includes(stato?.stato) || Boolean(detail.data);
    form.hidden = !pronto;
    accesso.hidden = pronto || docente;
    if (!pronto) {
        const login = stato?.stato === 'sessione';
        // Il primo accesso usa il rientro standard senza mostrare l’avviso di sessione scaduta.
        if (login && !AreaAlunni.eraAttiva()) document.body.classList.add('primo-ingresso');
        accesso.querySelector('p').textContent = login ?
            'Apri «I miei lavori» con la classe e il tuo codice personale. Tornerai qui per compilare la scheda.' :
            'Lavoro non disponibile. Ricarica la pagina per riprovare.';
        accesso.querySelector('a').hidden = !login;
        return;
    }
    consegnato = detail.data?._anim_consegnato === true;
    const lettura = docente || !stato?.modificabile || consegnato;
    salva.hidden = invia.hidden = lettura;
    salva.disabled = invia.disabled = lettura;
    if (numero) apriProgetto(lettura);
    if (lettura) blocca();
    if (consegnato) mostraConsegna();
});

form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.hidden || inInvio || consegnato || invia.disabled || !completo()) return;
    if (!confirm('Consegni il lavoro? Dopo la consegna potrai rileggerlo senza modificarlo.')) return;
    inInvio = true;
    const aperti = campi.filter(c => !c.disabled && !c.readOnly);
    blocca();
    esito.textContent = 'Consegna in corso…';
    const risultato = await consegnaProgressi().catch(() => ({ ok: false }));
    inInvio = false;
    consegnato = risultato.ok && !risultato.saltato;
    if (consegnato) return mostraConsegna();
    esito.textContent = risultato.messaggio || 'Consegna non confermata. Controlla la connessione e riprova.';
    if (Progress.statoProtetto()?.modificabile) {
        aperti.forEach(c => { c.disabled = false; c.readOnly = false; });
        salva.disabled = invia.disabled = false;
    }
});
window.addEventListener('mo:alunno-sessione-scaduta', () => location.reload());
