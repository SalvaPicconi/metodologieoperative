// Area docente: apre, chiude e cambia la password delle verifiche protette
// (supabase/migrations/20261224150000_verifiche_protette.sql).
const riquadro = document.getElementById('docente-verifiche-password');
const elenco = riquadro.querySelector('ul');
const stato = riquadro.querySelector('[role="status"]');

function nodo(tag, testo, attributi = {}) {
    const n = document.createElement(tag);
    if (testo) n.textContent = testo;
    for (const [k, v] of Object.entries(attributi)) n.setAttribute(k, v);
    return n;
}

function riga(v) {
    const li = nodo('li');
    const form = nodo('form');
    const campo = nodo('input', '', { type: 'text', autocomplete: 'off', spellcheck: 'false', minlength: '6', maxlength: '60',
        required: '', placeholder: 'Nuova password', 'aria-label': `Nuova password per ${v.titolo}` });
    const apri = nodo('button', v.aperta ? 'Cambia password' : 'Apri', { type: 'submit', class: 'docente-button docente-primary' });
    form.append(campo, apri);
    async function salva(password, messaggio) {
        form.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
            const fatto = await window.MODocente.chiama('docente_verifica_password', { p_page_path: v.page_path, p_password: password });
            if (!fatto) throw new Error('Verifica non trovata.');
            await carica();
            stato.textContent = messaggio;
        } catch (errore) {
            stato.textContent = window.MODocente.messaggioErrore(errore);
            form.querySelectorAll('button').forEach(b => { b.disabled = false; });
        }
    }
    form.addEventListener('submit', e => {
        e.preventDefault();
        salva(campo.value, `${v.titolo}: aperta con la password «${campo.value.trim().toLowerCase()}». Annotala: qui non si potrà rileggere.`);
    });
    if (v.aperta) {
        const chiudi = nodo('button', 'Chiudi', { type: 'button', class: 'docente-button' });
        chiudi.addEventListener('click', () => salva(null, `${v.titolo}: chiusa.`));
        form.append(chiudi);
    }
    const testa = nodo('p');
    testa.append(nodo('strong', v.titolo), ' ', nodo('span', v.aperta ? 'Aperta' : 'Chiusa', { 'data-aperta': String(v.aperta) }));
    li.append(testa, form);
    return li;
}

async function carica() {
    const righe = await window.MODocente.chiama('docente_verifiche_protette', {});
    elenco.replaceChildren(...righe.map(riga));
}

riquadro.addEventListener('toggle', async () => {
    if (!riquadro.open) return;
    stato.textContent = 'Caricamento…';
    try { await carica(); stato.textContent = ''; }
    catch (errore) { elenco.replaceChildren(); stato.textContent = window.MODocente.messaggioErrore(errore); }
});
