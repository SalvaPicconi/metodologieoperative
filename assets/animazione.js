import { AreaAlunni } from './alunni-sessione.js?v=20261122';
import { Progress } from './progress.js?v=20261212';
import { consegnaProgressi } from './progress-global.js?v=20261213ada';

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

function aggiornaCaso() {
    const n = numero.value.trim();
    const scheda = /^(0?[1-9]|1[0-8])$/.test(n) && $('caso-' + Number(n));
    $('scheda').replaceChildren();
    $('progetto').hidden = !scheda;
    $('avviso-caso').textContent = n && !scheda ? 'Usa un numero da 1 a 18.' : '';
    if (scheda) $('scheda').append(scheda.content.cloneNode(true));
    for (const c of campi.slice(1)) c.required = Boolean(scheda);
    invia.disabled = salva.disabled || !scheda;
    // Un cambio di numero non cancella mai il lavoro già scritto.
    if (!scheda) {
        $('riepilogo').hidden = true;
        $('anteprima').textContent = 'Rileggi il progetto';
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
    numero.addEventListener('input', aggiornaCaso);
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

function correggi(q) {
    const c = q.querySelector('[name]');
    if (!c.value.trim()) { c.reportValidity(); c.focus(); return; }
    const box = q.querySelector('.riscontro');
    const attesa = box.dataset.risposta;
    box.querySelector('strong').textContent = !attesa ? 'Confronta il ragionamento' :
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
    if (numero) aggiornaCaso();
    if (lettura) blocca();
    if (consegnato) mostraConsegna();
});

form.addEventListener('submit', async e => {
    e.preventDefault();
    if (inInvio || consegnato || invia.disabled || !completo()) return;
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
