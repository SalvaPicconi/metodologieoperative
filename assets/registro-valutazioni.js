/*
 * Registro delle valutazioni nell'Area docente (decisione del docente, 18/12/2026).
 *
 * Per la classe scelta e per quadrimestre: ogni alunno con la media ponderata per competenza (C1–C10),
 * il livello (sotto 6 non raggiunto, da 6 base, da 7,5 intermedio, da 9 avanzato) e la media complessiva
 * come voto proposto. Il docente conferma o modifica voto e livelli; la conferma si salva
 * (valutazioni_registro_conferma). Le fonti dei voti:
 *  - compiti e verifiche corretti sul sito: docente_riepilogo_valutazioni (voto pubblicato);
 *  - la verifica «L'operatore sociale»: stessa funzione, parte «operatore»;
 *  - laboratorio: valutazioni_laboratorio_elenco.
 * Peso e competenze di ogni attività vengono da valutazione-pesi.json (catalogo approvato dal docente).
 * Il pannello si disegna quando progress-dashboard.js manda «mo:docente-registro».
 */
const V = window.MOValutazione;
const D = window.MODocente;
const $ = id => document.getElementById(id);
const h = v => String(v ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const sigla = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const OPERATORE = 'materiali/biennio/verifica-operatore-terza.html';
const LIVELLI = ['non raggiunto', 'base', 'intermedio', 'avanzato'];
const fmtData = d => new Date(String(d).length === 10 ? d + 'T12:00' : d).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' });

let contesto = null;          // { classe, anno }
let dati = null;              // { pesi, alunni: Map(codice → voti[]), senzaPeso, conferme: Map }
let quadrimestre = null;

function stato(testo) { $('registro-stato').textContent = testo; }

async function carica(classe, anno) {
    const [pesi, riepilogo, lab, conferme] = await Promise.all([
        V.carica(new URL('.', document.baseURI)),
        D.chiama('docente_riepilogo_valutazioni', { p_limite: 5000 }),
        D.chiama('valutazioni_laboratorio_elenco', { p_school_year: anno, p_classe: classe }).catch(e => { if (e?.code === 'PGRST202') return null; throw e; }),
        D.chiama('valutazioni_registro_elenco', { p_school_year: anno, p_classe: classe }).catch(e => { if (e?.code === 'PGRST202') return null; throw e; })
    ]);
    if (!pesi) throw new Error('Catalogo dei pesi non disponibile.');
    const alunni = new Map(), senzaPeso = new Map();
    const aggiungi = (codice, voce) => {
        if (!codice) return;
        if (!alunni.has(codice)) alunni.set(codice, []);
        if (voce) alunni.get(codice).push(voce);
    };
    const daRiepilogo = (r, pagina, data) => {
        if (sigla(r.classe_confermata || r.class_code) !== classe) return;
        if (Number(r.school_year) !== anno) return;
        const codice = sigla(r.codice_confermato || r.student_code);
        const voto = r.valutazione?.voto;
        aggiungi(codice, null);
        if (!voto || V.votoNumero(voto) === null) return;
        const voce = pesi.attivita[pagina];
        if (!voce) { senzaPeso.set(pagina, (senzaPeso.get(pagina) || 0) + 1); return; }
        aggiungi(codice, { fonte: voce.tipo === 'verifica' ? 'Verifica' : 'Compito web', titolo: voce.titolo, data,
                           voto: V.votoNumero(voto), peso: voce.peso, competenze: voce.competenze, pagina });
    };
    for (const r of riepilogo?.lavori || []) daRiepilogo(r, V.chiavePagina(r.page_path), r.updated_at);
    for (const r of riepilogo?.operatore || []) daRiepilogo(r, OPERATORE, r.consegnato_il || r.updated_at);
    for (const v of lab || []) {
        aggiungi(v.codice, { fonte: 'Laboratorio', titolo: v.titolo, data: v.data, voto: v.voto === null ? null : Number(v.voto),
                             peso: v.peso, competenze: v.competenze || [] });
    }
    for (const lista of alunni.values()) for (let i = lista.length - 1; i >= 0; i--) if (lista[i].voto === null) lista.splice(i, 1);
    const mappaConferme = new Map((conferme || []).map(c => [`${c.codice}|${c.quadrimestre}`, c]));
    return { pesi, alunni, senzaPeso, conferme: mappaConferme, mancaDb: lab === null || conferme === null };
}

function vociDel(codice, q) {
    const fine = dati.pesi.quadrimestri.finePrimo;
    return (dati.alunni.get(codice) || []).filter(v => q === 0 || V.periodo(v.data, fine)?.quadrimestre === q)
        .sort((a, b) => String(a.data).localeCompare(String(b.data)));
}

function disegna() {
    const q = quadrimestre;
    const soglie = dati.pesi.livelliCompetenza;
    const codici = [...dati.alunni.keys()].sort();
    const avvisi = [];
    if (dati.mancaDb) avvisi.push('Voti di laboratorio e conferme non ancora attivi sul database: per ora contano solo compiti e verifiche.');
    if (dati.senzaPeso.size) avvisi.push(`Voti di attività senza peso nel catalogo (non contano): ${[...dati.senzaPeso.keys()].map(h).join(', ')}.`);
    const righe = codici.map(codice => {
        const voci = vociDel(codice, q);
        const m = V.media(voci, soglie);
        const proposta = V.mezzoVoto(m.complessiva);
        const conf = q ? dati.conferme.get(`${codice}|${q}`) : null;
        const cambiata = conf && conf.proposta?.media !== undefined && conf.proposta.media !== m.complessiva;
        const comp = m.competenze.map(c => `<li><strong>${h(c.competenza)}</strong> ${h(V.testoVoto(c.media))} · ${h(c.livello)}
            ${q ? `<select data-livello="${h(c.competenza)}" aria-label="Livello ${h(c.competenza)} di ${h(codice.toLowerCase())}">${LIVELLI.map(l => `<option${(conf?.livelli?.[c.competenza] || c.livello) === l ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}
            <small>(${c.attivita} ${c.attivita === 1 ? 'voto' : 'voti'}, pesi ${c.pesi})</small></li>`).join('');
        const dettaglio = voci.length ? `<table class="registro-voci"><thead><tr><th>Data</th><th>Attività</th><th>Voto</th><th>Peso</th><th>Competenza</th></tr></thead><tbody>${voci.map(v => `<tr>
            <td>${h(fmtData(v.data))}</td><td><span class="registro-fonte">${h(v.fonte)}</span> ${h(v.titolo)}</td><td><strong>${h(V.testoVoto(v.voto))}</strong></td>
            <td>${v.peso}</td><td>${h(v.competenze.join(', ') || 'solo complessiva')}</td></tr>`).join('')}</tbody></table>` : '<p class="docente-muted">Nessun voto nel periodo.</p>';
        return `<li class="registro-alunno" data-codice="${h(codice)}">
            <div class="registro-riga">
              <strong class="registro-nome">${h(codice.toLowerCase())}</strong>
              <div class="registro-media"><span>Media ponderata</span><strong>${h(V.testoVoto(m.complessiva))}</strong><small>${h(m.livello || 'nessun voto')}</small></div>
              ${q ? `<div class="registro-conferma">
                <label>Voto ${q}° quadrimestre <input data-voto inputmode="decimal" maxlength="5" value="${h(conf?.voto != null ? V.testoVoto(Number(conf.voto)) : (proposta ? V.testoVoto(proposta) : ''))}" placeholder="—"></label>
                <button type="button" class="docente-button${conf ? '' : ' docente-primary'}" data-conferma ${m.attivita ? '' : 'disabled'}>${conf ? 'Aggiorna' : 'Conferma'}</button>
                <small data-esito>${conf ? `Confermato il ${h(fmtData(conf.confermato_il))}${cambiata ? ` · la media è cambiata dopo la conferma (era ${h(V.testoVoto(conf.proposta.media))})` : ''}` : (proposta ? `Proposta: ${h(V.testoVoto(proposta))}` : '')}</small>
              </div>` : ''}
            </div>
            ${m.competenze.length ? `<ul class="registro-competenze">${comp}</ul>` : ''}
            <details><summary>${m.attivita} ${m.attivita === 1 ? 'voto' : 'voti'} nel periodo</summary>${dettaglio}</details>
        </li>`;
    }).join('');
    $('registro-contenuto').innerHTML = `${avvisi.map(a => `<p class="docente-avviso">${a}</p>`).join('')}
        ${codici.length ? `<ul class="registro-elenco">${righe}</ul>` : '<p class="docente-muted">Nessun alunno con voti in questa classe.</p>'}`;
    stato(q ? `${codici.length} alunni · ${q}° quadrimestre. La media è una proposta: conferma o cambia voto e livelli.`
            : `${codici.length} alunni · tutto l’anno (solo consultazione: si conferma per quadrimestre).`);
}

async function conferma(li, bottone) {
    const codice = li.dataset.codice, q = quadrimestre;
    const esito = li.querySelector('[data-esito]');
    const voto = li.querySelector('[data-voto]').value.trim();
    if (voto && V.votoNumero(voto) === null) { esito.textContent = 'Il voto va da 1 a 10.'; return; }
    const voci = vociDel(codice, q);
    const m = V.media(voci, dati.pesi.livelliCompetenza);
    const livelli = Object.fromEntries([...li.querySelectorAll('[data-livello]')].map(s => [s.dataset.livello, s.value]));
    bottone.disabled = true;
    try {
        const r = await D.chiama('valutazioni_registro_conferma', { p_voce: {
            school_year: contesto.anno, classe: contesto.classe, codice, quadrimestre: q,
            proposta: { media: m.complessiva, livello: m.livello, competenze: m.competenze, voti: voci.length },
            voto: voto ? String(V.votoNumero(voto)) : '', livelli } });
        dati.conferme.set(`${codice}|${q}`, r);
        bottone.textContent = 'Aggiorna';
        bottone.classList.remove('docente-primary');
        esito.textContent = `Confermato il ${fmtData(r.confermato_il)}`;
    } catch (e) {
        esito.textContent = e?.code === 'PGRST202' ? 'Conferme non ancora attive sul database.' : `Non salvato: ${D.messaggioErrore(e)}`;
    } finally { bottone.disabled = false; }
}

window.addEventListener('mo:docente-registro', async event => {
    const classe = sigla(event.detail.classCode), anno = Number(event.detail.schoolYear);
    if (!Number.isFinite(anno)) { stato('Scegli un anno scolastico.'); return; }
    if (contesto && contesto.classe === classe && contesto.anno === anno && dati) { disegna(); return; }
    contesto = { classe, anno };
    if (quadrimestre === null) {
        const ora = V.periodo(new Date());
        quadrimestre = ora && ora.anno === anno ? ora.quadrimestre : 1;
    }
    for (const b of document.querySelectorAll('[data-registro-q]')) b.setAttribute('aria-pressed', String(Number(b.dataset.registroQ) === quadrimestre));
    $('registro-contenuto').innerHTML = '';
    stato('Carico i voti…');
    try {
        dati = await carica(classe, anno);
        if (contesto.classe === classe && contesto.anno === anno) disegna();
    } catch (e) {
        dati = null;
        stato(`Registro non disponibile: ${D.messaggioErrore(e)}`);
    }
});

document.addEventListener('click', event => {
    const q = event.target.closest('[data-registro-q]');
    if (q && dati) {
        quadrimestre = Number(q.dataset.registroQ);
        for (const b of document.querySelectorAll('[data-registro-q]')) b.setAttribute('aria-pressed', String(b === q));
        disegna();
    }
    const b = event.target.closest('[data-conferma]');
    if (b) conferma(b.closest('.registro-alunno'), b);
});
