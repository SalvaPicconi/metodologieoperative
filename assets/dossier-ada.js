import { aggiungiTutor } from './dossier-ada-tutor.js?v=20261213chat2';
import { Progress } from './progress.js?v=20261223codici';
import { consegnaProgressi } from './progress-global.js?v=20261223codici';

const modulo = document.querySelector('#ada-form');
const invia = document.querySelector('#ada-consegna');
const stato = document.querySelector('#ada-stato');
const accesso = document.querySelector('#ada-accesso');
const campi = Array.from(modulo.querySelectorAll('textarea'));

const tutor = campi.map(aggiungiTutor);
tutor[0].open = true;

let consegnato = false;
let inInvio = false;

function blocca() {
    campi.forEach(campo => { campo.readOnly = true; });
    tutor.forEach(aiuto => { aiuto.hidden = true; });
}

window.addEventListener('mo:progress-restored', evento => {
    const docente = Boolean(window.MOCorrezioneDati);
    const dati = evento.detail?.data;
    const lavoro = Progress.statoProtetto();
    const leggibile = docente ? Boolean(dati) : ['nuovo', 'in_corso', 'archivio'].includes(lavoro?.stato) || Boolean(dati);
    modulo.hidden = !leggibile;
    accesso.hidden = docente || leggibile;
    if (!leggibile && !docente) accesso.textContent = 'Accedi a «I miei lavori» per aprire il dossier e la chat con il tutor.';
    consegnato = dati?._ada_consegnato === true;
    invia.hidden = docente;
    invia.disabled = docente || !lavoro?.modificabile || consegnato || inInvio;
    if (consegnato) stato.textContent = docente ? 'Dossier consegnato.' : 'Dossier consegnato. Qui puoi rileggere il lavoro e l’eventuale correzione.';
    if (invia.disabled) blocca();
    else {
        campi.forEach(campo => { campo.readOnly = false; });
        tutor.forEach(aiuto => { aiuto.hidden = false; });
    }
});

modulo.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (inInvio || consegnato || invia.disabled) return;
    const incompleto = campi.find(campo => !campo.value.trim());
    if (incompleto) {
        stato.textContent = 'Completa le cinque parti prima di consegnare.';
        incompleto.focus();
        return;
    }
    if (!window.confirm('Vuoi consegnare il dossier? Potrai rileggerlo dopo la consegna.')) return;
    inInvio = true;
    invia.disabled = true;
    blocca();
    stato.textContent = 'Consegna in corso…';
    const esito = await consegnaProgressi();
    consegnato = esito.ok;
    inInvio = false;
    if (consegnato) {
        stato.textContent = 'Dossier consegnato. Lo trovi in «I miei lavori».';
        return;
    }
    const modificabile = Progress.statoProtetto()?.modificabile && !esito.consegnato;
    campi.forEach(campo => { campo.readOnly = !modificabile; });
    invia.disabled = !modificabile;
    tutor.forEach(aiuto => { aiuto.hidden = !modificabile; });
    stato.textContent = esito.messaggio || 'Consegna da verificare. Ricarica per controllare lo stato del dossier.';
});

window.addEventListener('mo:alunno-sessione-scaduta', () => location.reload());
