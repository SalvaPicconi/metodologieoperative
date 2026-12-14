import { startPresentation } from './anzianita-presentazione.js?v=20261214a';

const docente = window.MODocente;
const accesso = document.getElementById('accesso');
const form = document.getElementById('login');
const password = document.getElementById('password');
const esito = document.getElementById('esito');
const riprova = document.getElementById('riprova');
let aperta = false;
let inAttesa = false;
let verificaInCorso = false;

function blocca() {
  // Togli anche l'indice e la versione stampabile prima di lasciare lo schermo condiviso.
  aperta = false;
  document.getElementById('index-dialog')?.close();
  document.body.replaceChildren();
  location.reload();
}

async function apri(conPassword = false) {
  if (inAttesa || aperta) return;
  inAttesa = true;
  form.hidden = riprova.hidden = true;
  esito.textContent = 'Verifica della sessione…';
  try {
    if (conPassword) await docente.accedi(password.value);
    if (!docente.attivo()) {
      esito.textContent = '';
      form.hidden = false;
      return;
    }
    const dati = await docente.chiamaFunzione('uda9-lezione', {vista:'docente'});
    if (dati?.vista !== 'docente' || !dati.html || !docente.attivo()) throw Error();
    const source = new DOMParser().parseFromString(dati.html, 'text/html');
    const style = source.getElementById('lesson-styles');
    const deck = source.querySelector('.deck');
    const index = source.getElementById('index-dialog');
    if (!style || !deck || !index) throw Error();
    const esci = document.createElement('button');
    esci.type = 'button';
    esci.id = 'esci-lim';
    esci.textContent = 'Esci';
    esci.title = 'Chiudi la sessione docente su questo browser';
    esci.addEventListener('click', () => {
      docente.esci();
      blocca();
    });
    deck.querySelector('.toolbar-actions').prepend(esci);
    style.textContent += '.toolbar-actions{display:flex;align-items:center}#esci-lim{padding:.35rem .5rem}@media(max-width:410px){#mode-button{font-size:.8rem}#fullscreen{padding-inline:.25em}}';
    document.getElementById('accesso-stile').replaceWith(style);
    accesso.replaceWith(deck, index);
    aperta = true;
    startPresentation(deck);
  } catch (e) {
    if (aperta) return blocca();
    if (docente.attivo()) {
      esito.textContent = 'Non riesco ad aprire la presentazione. Controlla la connessione e riprova.';
      riprova.hidden = false;
    } else {
      form.hidden = false;
      esito.textContent = docente.messaggioErrore(e);
      password.focus();
    }
  } finally {
    password.value = '';
    inAttesa = false;
  }
}

async function verifica() {
  if (!aperta || verificaInCorso) return;
  if (!docente.attivo()) return blocca();
  verificaInCorso = true;
  try {
    await docente.chiama('alunni_docente_stato', {});
  } catch (e) {
    if (e.code === '42501' || !docente.attivo()) blocca();
  } finally {
    verificaInCorso = false;
  }
}

form.addEventListener('submit', event => { event.preventDefault(); apri(true); });
riprova.addEventListener('click', () => apri());
window.addEventListener('storage', e => {
  if ((e.key === 'mo:docente-token' || !e.key) && (aperta || inAttesa)) blocca();
});
window.addEventListener('pagehide', () => {
  if (aperta) document.body.replaceChildren();
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) verifica(); });
setInterval(() => {
  if (aperta && !docente.attivo()) blocca();
}, 1000);
setInterval(() => { if (!document.hidden) verifica(); }, 60000);
apri();
