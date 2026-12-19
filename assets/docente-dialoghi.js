// Domande degli alunni sulle correzioni (19/12/2026).
// Elenco dei dialoghi aperti: messaggi dell'alunno non ancora letti dal docente o ancora senza risposta.
// Ogni voce apre la pagina di correzione, dove il docente legge tutto il dialogo e risponde.
const get = id => document.getElementById(id);
const sezione = get('dashboard-dialoghi');
const elenco = get('docente-dialoghi-elenco');
const stato = get('docente-dialoghi-stato');
const cruscotto = get('docente-dashboard-content');
const CHI = { alunno: 'Alunno', correttore: 'Correttore automatico', docente: 'Tu' };

function nodo(tag, testo, classe) {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (testo !== undefined) n.textContent = testo;
    return n;
}

function quando(t) {
    try { return new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
    catch { return ''; }
}

function link(d) {
    const q = new URLSearchParams({ docente: '1', doc_class: d.classe || '', doc_student: d.codice || '', correzione: d.progress_id });
    return `${String(d.page_path || '').replace(/^\/+/, '')}?${q}`;
}

let inCorso = false;
async function carica() {
    if (inCorso || !window.MODocente?.attivo() || cruscotto?.classList.contains('hidden')) return;
    inCorso = true;
    try {
        const dati = await window.MODocente.chiama('docente_dialoghi', { p_solo_aperti: true });
        const lista = Array.isArray(dati) ? dati : [];
        sezione.hidden = false;
        const nuovi = lista.reduce((t, d) => t + (Number(d.da_leggere) || 0), 0);
        stato.textContent = lista.length
            ? `${nuovi} messaggi da leggere in ${lista.length} ${lista.length === 1 ? 'dialogo' : 'dialoghi'}.`
            : 'Nessuna domanda nuova degli alunni.';
        elenco.replaceChildren(...lista.map(d => {
            const li = nodo('li');
            const a = nodo('a', `${d.classe || ''} · ${d.codice || ''} · ${d.titolo || d.page_path}`);
            a.href = link(d);
            li.append(a);
            if (d.senza_risposta) li.append(nodo('span', ' · in attesa di risposta', 'docente-dialoghi-attesa'));
            const ultimi = (d.messaggi || []).slice(-2);
            for (const m of ultimi) {
                const p = nodo('p', `${CHI[m.autore] || m.autore} (${quando(m.creato_il)}): ${m.testo}`);
                li.append(p);
            }
            return li;
        }));
    } catch (e) {
        stato.textContent = 'Non riesco a leggere le domande degli alunni: riprova con «Aggiorna dati».';
        sezione.hidden = false;
    } finally {
        inCorso = false;
    }
}

// Si carica appena il docente entra, poi ogni due minuti e a ogni «Aggiorna dati».
new MutationObserver(carica).observe(cruscotto, { attributes: true, attributeFilter: ['class'] });
get('refresh-dashboard')?.addEventListener('click', () => setTimeout(carica, 300));
setInterval(() => { if (!document.hidden) carica(); }, 120000);
carica();
