/*
 * Area docente · vista «Strada delle competenze» (percorso_quinquennale_ssas.html), solo classi quinte.
 * Mostra le sei schede di gruppo (bozza e versione sulla montagna) e i rami personali con il codice
 * di chi li ha scritti, più gli iscritti che non hanno ancora un ramo. Sola lettura: passa da
 * MODocente.chiama, cioè dalla sessione docente verificata dal database (laboratorio_ssas_docente).
 */
import { competenze, gruppi } from './percorso-quinquennale-dati.js';

const SIMBOLI = { foglia: '❧ Foglia', stella: '★ Stella', ponte: '⌒ Ponte', scintilla: '✦ Scintilla', passo: '● Passo' };
const contenitore = () => document.getElementById('montagna-contenuto');
let contesto = { classCode: '', schoolYear: '' };
let turno = 0;

const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const sigla = c => String(c || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
const codice = c => c ? `<code>${esc(String(c).toLowerCase())}</code>` : '<span class="docente-muted">non iscritto</span>';
const data = v => Number.isFinite(Date.parse(v))
    ? new Date(v).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }) : '—';
const nomeTappa = t => gruppi[t - 1] ? `${t} · ${gruppi[t - 1].anno} — ${gruppi[t - 1].titolo}` : `Tappa ${t}`;
const voceConoscenza = (t, id) => gruppi[t - 1]?.conoscenze[Number(String(id).slice(1)) - 1] || id;
const voceCompetenza = id => {
    const n = Number(String(id).slice(1));
    return competenze[n - 1] ? `${id} ${competenze[n - 1]}` : id;
};
const elenco = voci => voci.length ? `<ul class="montagna-voci">${voci.map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : '<span class="docente-muted">nessuna</span>';

function statoGruppo(g) {
    if (!g.montagna) return ['bozza', 'Solo bozza: non ancora sulla montagna'];
    if (!g.allineato) return ['modificato', 'Sulla montagna, con modifiche successive non condivise'];
    return ['ok', 'Sulla montagna'];
}

function schedaGruppo(t, g) {
    if (!g) {
        return `<article class="montagna-gruppo" data-stato="vuoto">
            <h5>${esc(nomeTappa(t))}</h5>
            <p class="montagna-stato" data-stato="vuoto">Scheda non ancora aperta da nessun gruppo.</p>
        </article>`;
    }
    const d = g.dati || {};
    const [chiave, etichetta] = statoGruppo(g);
    return `<article class="montagna-gruppo" data-stato="${chiave}">
        <h5>${esc(nomeTappa(t))}</h5>
        <p class="montagna-stato" data-stato="${chiave}">${esc(etichetta)}</p>
        <dl class="montagna-dati">
            <div><dt>Gruppo</dt><dd>${esc(d.nome || '—')}</dd></div>
            <div><dt>Componenti</dt><dd>${esc(d.compagni || '—')}</dd></div>
            <div><dt>Referente</dt><dd>${codice(g.referente)} · aggiornata ${esc(data(g.aggiornato_il))} · versione ${esc(g.versione)}</dd></div>
            <div><dt>Sintesi</dt><dd>${d.sintesi ? esc(d.sintesi) : '<span class="docente-muted">ancora vuota</span>'}</dd></div>
            <div><dt>Conoscenze</dt><dd>${elenco((d.conoscenze || []).map(id => voceConoscenza(t, id)))}</dd></div>
            <div><dt>Competenze</dt><dd>${elenco((d.competenze || []).map(voceCompetenza))}</dd></div>
        </dl>
        ${chiave === 'modificato' && g.montagna?.sintesi !== d.sintesi ? `<details><summary>Sintesi oggi sulla montagna</summary><p>${esc(g.montagna.sintesi || '')}</p></details>` : ''}
    </article>`;
}

async function disegna() {
    const box = contenitore();
    if (!box) return;
    const classe = sigla(contesto.classCode);
    const anno = Number(contesto.schoolYear);
    if (!/^5[A-Z]{1,4}$/.test(classe) || !Number.isInteger(anno)) {
        box.innerHTML = '<p class="docente-muted">La strada delle competenze è il laboratorio conclusivo delle classi quinte: scegli una quinta e un anno scolastico preciso.</p>';
        return;
    }
    const mio = ++turno;
    box.innerHTML = '<p class="docente-muted">Caricamento…</p>';
    let dati;
    try {
        dati = await window.MODocente.chiama('laboratorio_ssas_docente', { p_school_year: anno, p_sigla: classe });
    } catch (e) {
        if (mio !== turno) return;
        box.innerHTML = `<p class="docente-notice">${esc(e?.code === '42501' ? 'Sessione docente scaduta: accedi di nuovo.' : 'Lettura non riuscita. Riprova con «Aggiorna».')}</p>`;
        return;
    }
    if (mio !== turno) return;

    const perTappa = new Map((dati?.gruppi || []).map(g => [g.tappa, g]));
    const rami = dati?.rami || [];
    const attivi = rami.filter(r => r.tappa);
    const ritirati = rami.filter(r => !r.tappa);
    const alunni = dati?.alunni || [];
    const conRamo = new Set(attivi.map(r => r.codice));
    const senzaRamo = alunni.filter(c => !conRamo.has(c));
    const sullaMontagna = [...perTappa.values()].filter(g => g.montagna).length;

    const ramiPerTappa = [1, 2, 3, 4, 5, 6].map(t => {
        const qui = attivi.filter(r => r.tappa === t);
        if (!qui.length) return '';
        return `<h5>${esc(nomeTappa(t))} <span class="docente-muted">(${qui.length})</span></h5>
            <div class="table-wrapper"><table class="data-table montagna-rami">
                <thead><tr><th scope="col">Alunno</th><th scope="col">Simbolo</th><th scope="col">Frase</th></tr></thead>
                <tbody>${qui.map(r => `<tr><th scope="row">${codice(r.codice)}</th>
                    <td>${esc(SIMBOLI[r.simbolo] || '—')}</td>
                    <td>${r.testo ? esc(r.testo) : '<span class="docente-muted">solo simbolo</span>'}</td></tr>`).join('')}</tbody>
            </table></div>`;
    }).join('');

    box.innerHTML = `
        <dl class="docente-metrics montagna-metriche">
            <div><dt>Schede di gruppo aperte</dt><dd>${perTappa.size} / 6</dd></div>
            <div><dt>Tappe sulla montagna</dt><dd>${sullaMontagna} / 6</dd></div>
            <div><dt>Rami personali condivisi</dt><dd>${attivi.length}${alunni.length ? ` / ${alunni.length} iscritti` : ''}</dd></div>
        </dl>
        <p class="docente-muted">Gli alunni vedono la montagna senza nomi; qui ogni ramo porta il codice di chi l’ha scritto. <a href="percorso_quinquennale_ssas.html#cartellone">Apri il cartellone della classe</a></p>

        <h4>Lavoro dei gruppi</h4>
        <div class="montagna-gruppi">${[1, 2, 3, 4, 5, 6].map(t => schedaGruppo(t, perTappa.get(t))).join('')}</div>

        <h4>Rami personali</h4>
        ${ramiPerTappa || '<p class="docente-muted">Nessun ramo condiviso finora.</p>'}
        ${ritirati.length ? `<p class="docente-muted">Rami ritirati dagli alunni: ${ritirati.map(r => codice(r.codice)).join(', ')}.</p>` : ''}

        <h4>Chi non ha ancora un ramo</h4>
        ${senzaRamo.length ? `<p>${senzaRamo.map(c => codice(c)).join(' ')}</p>
            <p class="docente-muted">Elenco ricavato dai salvataggi dell’anno con questa classe: chi non ha mai salvato un lavoro con il suo codice non compare.</p>`
            : alunni.length ? '<p>Tutti gli iscritti hanno condiviso un ramo.</p>' : '<p class="docente-muted">Nessun iscritto a «I miei lavori» per questa classe.</p>'}`;
}

window.addEventListener('mo:docente-montagna', event => {
    contesto = { classCode: event.detail?.classCode || '', schoolYear: String(event.detail?.schoolYear || '') };
    disegna();
});

// Riepilogo di una riga nella lista «Attività della classe» (assets/progress-dashboard.js).
let turnoRiepilogo = 0;
window.addEventListener('mo:docente-montagna-riepilogo', async event => {
    const classe = sigla(event.detail?.classCode);
    const anno = Number(event.detail?.schoolYear);
    const mio = ++turnoRiepilogo;
    const scrivi = testo => document.querySelectorAll('[data-montagna-riepilogo]').forEach(el => { el.textContent = testo; });
    if (!/^5[A-Z]{1,4}$/.test(classe) || !Number.isInteger(anno)) {
        scrivi('Scegli un anno scolastico preciso per vedere il cartellone.');
        return;
    }
    try {
        const d = await window.MODocente.chiama('laboratorio_ssas_docente', { p_school_year: anno, p_sigla: classe });
        if (mio !== turnoRiepilogo) return;
        const gruppiAperti = (d?.gruppi || []).length;
        const montagna = (d?.gruppi || []).filter(g => g.montagna).length;
        const rami = (d?.rami || []).filter(r => r.tappa).length;
        const iscritti = (d?.alunni || []).length;
        const ultimo = (d?.gruppi || []).map(g => g.aggiornato_il).sort().pop();
        scrivi(`Gruppi: ${gruppiAperti}/6 schede aperte, ${montagna}/6 sulla montagna · Rami personali: ${rami}${iscritti ? ` su ${iscritti} alunni` : ''}${ultimo ? ` · ultima scheda ${data(ultimo)}` : ''}`);
    } catch (e) {
        if (mio !== turnoRiepilogo) return;
        scrivi(e?.code === '42501' ? 'Sessione docente scaduta: accedi di nuovo.' : 'Riepilogo non disponibile.');
    }
});
