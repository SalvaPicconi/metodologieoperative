/*
 * «Questa pagina ti è stata utile?» — feedback anonimo in fondo alle pagine (02/01/2027).
 *
 * Lo aggiunge scripts/package_aruba.py alla pubblicazione: nelle fonti non c'è. Invia soltanto pagina,
 * giudizio e commento (feedback_invia): mai classe, codice o sessione, anche se l'alunno è entrato.
 * Sta in uno Shadow DOM: i suoi campi non si confondono con le risposte che la pagina salva e gli stili
 * della pagina non lo toccano. Schema e ragioni: supabase/migrations/20270102120000_feedback_pagine.sql.
 */
(function () {
    'use strict';
    if (document.querySelector('mo-feedback')) return;
    // Il docente che corregge un elaborato non è un visitatore.
    if (new URLSearchParams(location.search).get('docente') === '1') return;

    const API = (function () {
        try {
            const locale = localStorage.getItem('mo:api-locale');
            if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(locale || '')) return locale;
        } catch { }
        return 'https://ruplzgcnheddmqqdephp.supabase.co';
    })();
    const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ1cGx6Z2NuaGVkZG1xcWRlcGhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxMTYyMjksImV4cCI6MjA3NTY5MjIyOX0.tOLIkgi5yTt61_0rMlXUqxnbil4DLD7kBaqZBVAv1CI';

    function pagina() {
        let p = location.pathname;
        try { p = decodeURIComponent(p); } catch { }
        return p.endsWith('/') ? p + 'index.html' : p;
    }

    const ospite = document.createElement('mo-feedback');
    ospite.className = 'non-stampare';
    const radice = ospite.attachShadow({ mode: 'open' });
    radice.innerHTML = `
<style>
  :host { all: initial; display: block; box-sizing: border-box; clear: both; width: 100%; grid-column: 1 / -1; flex: 0 0 auto;
    padding: 2rem 1rem 5.5rem; font-family: Inter, system-ui, sans-serif; font-size: 16px; line-height: 1.5; color: #1d2b3a; }
  @media print { :host { display: none !important; } }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }
  form, .grazie { max-width: 44rem; margin: 0 auto; padding: 1.1rem 1.2rem; background: #fff; border: 1px solid #dce4ed; border-radius: .9rem; text-align: left; }
  fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
  legend, .titolo { padding: 0; margin: 0 0 .6rem; font-weight: 700; color: #17385a; font-size: 1.05rem; }
  .scelte { display: flex; flex-wrap: wrap; gap: .5rem; }
  .scelte label { position: relative; cursor: pointer; }
  .scelte input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }
  .scelte span { display: inline-flex; align-items: center; min-height: 2.75rem; padding: .4rem 1.1rem; border: 1px solid #8396aa; border-radius: 99px; background: #fff; color: #17385a; font-weight: 600; }
  .scelte input:checked + span { background: #17385a; border-color: #17385a; color: #fff; }
  .scelte input:focus-visible + span, button:focus-visible, textarea:focus-visible { outline: 3px solid #d6105f; outline-offset: 2px; }
  .motivi { margin-bottom: .6rem; }
  .motivi span { font-weight: 500; font-size: .94rem; padding: .3rem .85rem; }
  .blocco { margin-top: 1.1rem; }
  .blocco > label, .blocco legend { display: block; font-weight: 700; color: #17385a; font-size: 1rem; margin: 0 0 .4rem; }
  textarea { display: block; width: 100%; min-height: 4.6rem; padding: .6rem .7rem; border: 1px solid #8396aa; border-radius: .5rem; font: inherit; color: inherit; background: #fff; resize: vertical; }
  .nota { margin: .9rem 0 0; font-size: .9rem; color: #4b5b6e; }
  button { margin-top: .9rem; min-height: 2.75rem; padding: .5rem 1.5rem; border: 0; border-radius: 99px; background: #d6105f; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
  button:disabled { opacity: .6; cursor: wait; }
  .errore { margin: .8rem 0 0; color: #a3123f; font-weight: 600; }
  .errore:empty { display: none; }
  .grazie { color: #17385a; font-weight: 700; }
</style>
<form novalidate>
  <fieldset>
    <legend>Questa pagina ti è stata utile?</legend>
    <div class="scelte">
      <label><input type="radio" name="giudizio" value="si"><span>Sì</span></label>
      <label><input type="radio" name="giudizio" value="in_parte"><span>In parte</span></label>
      <label><input type="radio" name="giudizio" value="no"><span>No</span></label>
    </div>
  </fieldset>
  <div class="dettagli" hidden>
    <div class="blocco">
      <label for="bene">Che cosa va bene? (facoltativo)</label>
      <textarea id="bene" maxlength="600" autocomplete="off"></textarea>
    </div>
    <fieldset class="blocco">
      <legend>Che cosa non va? (facoltativo)</legend>
      <div class="scelte motivi">
        <label><input type="checkbox" value="non_chiaro"><span>Non si capisce</span></label>
        <label><input type="checkbox" value="troppo_lungo"><span>Troppo lunga</span></label>
        <label><input type="checkbox" value="non_funziona"><span>Qualcosa non funziona</span></label>
        <label><input type="checkbox" value="errore"><span>C’è un errore</span></label>
      </div>
      <textarea id="male" maxlength="600" autocomplete="off" aria-label="Spiega che cosa non va"></textarea>
    </fieldset>
    <p class="nota">È anonimo: non scrivere nomi, codici o altri dati personali.</p>
    <button type="submit">Invia</button>
    <p class="errore" role="alert"></p>
  </div>
</form>
<p class="grazie" role="status" tabindex="-1" hidden>Grazie, il tuo parere è stato inviato.</p>`;

    const form = radice.querySelector('form');
    const dettagli = radice.querySelector('.dettagli');
    const invia = radice.querySelector('button');
    const errore = radice.querySelector('.errore');
    const grazie = radice.querySelector('.grazie');

    // La pagina ascolta input, clic e tasti su tutto il documento (salvataggi, scorciatoie): qui non la riguardano.
    ['input', 'change', 'click', 'keydown', 'keyup', 'keypress', 'paste', 'submit', 'focusin', 'focusout', 'pointerdown', 'touchstart']
        .forEach(tipo => radice.addEventListener(tipo, e => e.stopPropagation(), { passive: true }));

    form.addEventListener('change', e => { if (e.target.name === 'giudizio') dettagli.hidden = false; });
    form.addEventListener('submit', async e => {
        e.preventDefault();
        const giudizio = form.querySelector('[name=giudizio]:checked')?.value;
        if (!giudizio || invia.disabled) return;
        invia.disabled = true;
        errore.textContent = '';
        try {
            const res = await fetch(`${API}/rest/v1/rpc/feedback_invia`, {
                method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
                headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    p_pagina: pagina(), p_giudizio: giudizio,
                    p_motivi: [...form.querySelectorAll('[type=checkbox]:checked')].map(c => c.value),
                    p_bene: radice.getElementById('bene').value, p_male: radice.getElementById('male').value
                })
            });
            if (!res.ok) {
                const dati = await res.json().catch(() => null);
                throw new Error(dati?.code === '54000' ? 'limite' : 'rete');
            }
            form.hidden = true;
            grazie.hidden = false;
            grazie.focus({ preventScroll: true });
        } catch (err) {
            errore.textContent = err.message === 'limite'
                ? 'Sono arrivati troppi pareri da questa rete: riprova più tardi.'
                : 'Invio non riuscito: controlla la rete e riprova.';
            invia.disabled = false;
        }
    });

    // Alcune pagine hanno barre fisse in basso (salvataggio, avanti e indietro): si lascia spazio perché non coprano «Invia».
    function spazio() {
        const fisso = y => document.elementsFromPoint(innerWidth / 2, y).some(el => {
            while (el && el !== document.body && getComputedStyle(el).position !== 'fixed') el = el.parentElement;
            return el && el !== document.body && el !== document.documentElement;
        });
        let alto = 0;
        while (alto < innerHeight && fisso(innerHeight - alto - 6)) alto += 12;
        // Oltre metà schermo è una finestra di accesso, non una barra.
        if (alto < innerHeight / 2) ospite.style.paddingBottom = Math.max(88, alto + 32) + 'px';
    }

    function colloca() {
        const piede = [...document.querySelectorAll('body > footer')].pop();
        if (piede) piede.before(ospite);
        else document.body.append(ospite);
        new IntersectionObserver(voci => { if (voci[0].isIntersecting) spazio(); }).observe(ospite);
        form.addEventListener('change', spazio);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', colloca);
    else colloca();
})();
