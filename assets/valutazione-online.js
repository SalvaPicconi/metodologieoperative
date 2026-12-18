/*
 * Voti di laboratorio online (decisione del docente, 18/12/2026).
 *
 * Nella pagina «Valutazione artefatti e attività laboratoriali» il docente, con la password dell'Area
 * docente, sceglie classe, attività e data; per ogni alunno (codice della classe) compila la rubrica
 * a cinque criteri (1–5) e conferma il voto in decimi proposto dal totale. Ogni riga si salva da sola in
 * private.valutazioni_laboratorio (funzioni valutazioni_laboratorio_*), con peso e competenze dell'attività
 * presi dal catalogo valutazione-pesi.json: così il voto entra nella media ponderata dell'Area docente.
 * Le schede «nel browser» della pagina restano come prima, per chi vuole solo osservare senza registrare.
 */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const h = v => String(v ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
    const V = window.MOValutazione, R = window.MORubrics, D = window.MODocente;
    const radice = document.getElementById('vo-registro');
    if (!radice || !V || !R || !D) return;

    const ANNI = ['', 'Primo anno', 'Secondo anno', 'Terzo anno', 'Quarto anno', 'Quinto anno'];
    const oggi = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
    const stato = { anno: V.periodo(new Date()).anno, pesi: null, classi: [], voti: [], scelta: null, righe: new Map(), timer: new Map() };

    function attivitaPerAnno(classe) {
        const anno = ANNI[Number(String(classe || '')[0])] || '';
        return Object.entries(stato.pesi?.attivita || {})
            .filter(([, v]) => v.tipo === 'laboratorio' && (!anno || !v.anni.length || v.anni.includes(anno)))
            .sort((a, b) => ordine(a) - ordine(b) || a[1].titolo.localeCompare(b[1].titolo, 'it'));
    }
    // Prima le attività di laboratorio del catalogo, poi le prove esperte nell'ordine delle UDA.
    const ordine = ([id]) => id.startsWith('uda:') ? 100 + parseInt(id.split(':')[2], 10) : 0;
    const descrivi = v => `Peso ${v.peso} su 3 (${v.livello}) · ${v.competenze.length ? 'competenza ' + v.competenze.join(' e ') : 'solo media complessiva'}`;

    function avviso(testo, errore) {
        const p = $('vo-stato');
        p.textContent = testo;
        p.classList.toggle('vo-errore', Boolean(errore));
    }

    async function chiama(nome, args) {
        try { return await D.chiama(nome, args); }
        catch (e) {
            if (e?.code === '42501') { mostraAccesso(); throw e; }
            if (e?.code === 'PGRST202') e.message = 'Il registro online non è ancora attivo sul database.';
            throw e;
        }
    }

    function mostraAccesso() {
        radice.innerHTML = `<div class="vo-testa"><div><p class="val-eyebrow">REGISTRO ONLINE</p><h3>Voti di laboratorio legati alla classe</h3>
            <p>Con la password dell’Area docente scegli classe e attività: per ogni alunno compili la rubrica e confermi il voto, che entra nella media ponderata per competenze.</p></div>
            <button class="val-btn val-primary" id="vo-accedi" type="button">Accedi</button></div>`;
        $('vo-accedi').addEventListener('click', async () => { if (await D.assicura('Password dell’Area docente:')) avvia(); });
    }

    async function avvia() {
        radice.innerHTML = `<div class="vo-testa"><div><p class="val-eyebrow">REGISTRO ONLINE · ${h(stato.anno)}/${String((stato.anno + 1) % 100).padStart(2, '0')}</p>
            <h3>Voti di laboratorio legati alla classe</h3><p id="vo-stato" role="status">Caricamento…</p></div></div>
            <form id="vo-scelta" class="vo-scelta">
              <div><label for="vo-classe">Classe</label><select id="vo-classe" required></select></div>
              <div class="vo-largo"><label for="vo-attivita">Attività</label><select id="vo-attivita" required></select></div>
              <div><label for="vo-data">Data</label><input id="vo-data" type="date" required value="${oggi()}"></div>
              <div><label for="vo-rubrica">Rubrica</label><select id="vo-rubrica">${Object.entries(R.rubrics).map(([k, r]) => `<option value="${k}">${h(r.title)}</option>`).join('')}</select></div>
              <div id="vo-altra" class="vo-altra vo-largo" hidden></div>
              <p id="vo-peso" class="vo-peso vo-largo"></p>
              <div class="vo-largo"><button class="val-btn val-primary" type="submit">Apri i voti della classe</button></div>
            </form>
            <div id="vo-griglia"></div>
            <details class="vo-gia"><summary>Voti di laboratorio già registrati in questa classe</summary><div id="vo-elenco"></div></details>`;
        try {
            [stato.pesi, stato.classi] = await Promise.all([V.carica(new URL('.', document.baseURI)), chiama('valutazioni_docente_classi', { p_school_year: stato.anno })]);
        } catch (e) { if (e?.code !== '42501') avviso(e.message || 'Caricamento non riuscito.', true); return; }
        if (!stato.pesi) { avviso('Catalogo dei pesi non disponibile.', true); return; }
        $('vo-classe').innerHTML = stato.classi.map(c => `<option>${h(c.sigla)}</option>`).join('') || '<option value="">Nessuna classe</option>';
        avviso(stato.classi.length ? 'Scegli classe, attività e data.' : 'Nessuna classe con alunni riconosciuti per quest’anno.');
        $('vo-classe').addEventListener('change', () => { riempiAttivita(); caricaElenco(); });
        $('vo-attivita').addEventListener('change', aggiornaPeso);
        $('vo-scelta').addEventListener('submit', e => { e.preventDefault(); apriGriglia(); });
        riempiAttivita();
        caricaElenco();
    }

    function riempiAttivita() {
        const voci = attivitaPerAnno($('vo-classe').value);
        $('vo-attivita').innerHTML = voci.map(([id, v]) => `<option value="${h(id)}">${h(v.titolo)}</option>`).join('')
            + '<option value="__altra">Altra attività (peso con la griglia)…</option>';
        aggiornaPeso();
    }

    function aggiornaPeso() {
        const id = $('vo-attivita').value, altra = $('vo-altra');
        if (id !== '__altra') {
            altra.hidden = true;
            const v = stato.pesi.attivita[id];
            $('vo-peso').textContent = v ? descrivi(v) : '';
            return;
        }
        if (!altra.innerHTML) {
            altra.innerHTML = `<label for="vo-altra-titolo">Titolo dell’attività</label><input id="vo-altra-titolo" maxlength="120" placeholder="Es. Cartellone sui servizi">
                <div class="vo-criteri">${stato.pesi.criteri.map((c, i) => `<label>${h(c.titolo)}<select data-criterio="${i}">${c.livelli.map((l, j) => `<option value="${j}">${j} · ${h(l)}</option>`).join('')}</select></label>`).join('')}</div>
                <label for="vo-altra-comp">Competenza</label><select id="vo-altra-comp"><option value="">Solo media complessiva</option>${Object.entries(stato.pesi.competenze).map(([k, t]) => `<option value="${k}">${k} · ${h(t.slice(0, 80))}${t.length > 80 ? '…' : ''}</option>`).join('')}</select>`;
            altra.addEventListener('change', aggiornaPeso);
        }
        altra.hidden = false;
        const punti = [...altra.querySelectorAll('[data-criterio]')].map(s => Number(s.value));
        const somma = punti.reduce((a, b) => a + b, 0);
        const soglia = stato.pesi.soglie.find(s => somma <= s.finoA);
        $('vo-peso').textContent = `Punti ${somma} su 12 → peso ${soglia.peso} su 3 (${soglia.nome})`;
    }

    function sceltaCorrente() {
        const classe = $('vo-classe').value, id = $('vo-attivita').value, data = $('vo-data').value;
        if (!classe || !id || !data) return null;
        if (id !== '__altra') {
            const v = stato.pesi.attivita[id];
            return { classe, data, attivita: id, titolo: v.titolo, peso: v.peso, competenze: v.competenze };
        }
        const titolo = $('vo-altra-titolo').value.trim().replace(/\s+/g, ' ');
        if (!titolo) { avviso('Scrivi il titolo dell’attività.', true); return null; }
        const somma = [...document.querySelectorAll('#vo-altra [data-criterio]')].reduce((a, s) => a + Number(s.value), 0);
        const comp = $('vo-altra-comp').value;
        return { classe, data, attivita: 'altra:' + titolo.toLocaleLowerCase('it').slice(0, 150), titolo,
                 peso: stato.pesi.soglie.find(s => somma <= s.finoA).peso, competenze: comp ? [comp] : [] };
    }

    async function caricaElenco() {
        const classe = $('vo-classe').value;
        if (!classe) return;
        try { stato.voti = await chiama('valutazioni_laboratorio_elenco', { p_school_year: stato.anno, p_classe: classe }); }
        catch { stato.voti = []; }
        const gruppi = new Map();
        for (const v of stato.voti) {
            const k = v.attivita + '|' + v.data;
            if (!gruppi.has(k)) gruppi.set(k, { ...v, n: 0 });
            gruppi.get(k).n++;
        }
        $('vo-elenco').innerHTML = gruppi.size ? `<ul class="vo-lista">${[...gruppi.values()].map(g => `<li>
            <span><strong>${h(g.titolo)}</strong> · ${h(new Date(g.data + 'T12:00').toLocaleDateString('it-IT'))} · ${g.n} ${g.n === 1 ? 'voto' : 'voti'} · peso ${g.peso}</span>
            <button type="button" class="val-btn" data-riapri="${h(g.attivita)}|${h(g.data)}">Apri</button></li>`).join('')}</ul>`
            : '<p class="val-muted">Ancora nessun voto di laboratorio per questa classe.</p>';
        $('vo-elenco').querySelectorAll('[data-riapri]').forEach(b => b.addEventListener('click', () => {
            const [attivita, data] = b.dataset.riapri.split('|');
            const v = stato.voti.find(x => x.attivita === attivita && x.data === data);
            stato.scelta = { classe, data, attivita, titolo: v.titolo, peso: v.peso, competenze: v.competenze };
            $('vo-data').value = data;
            if ([...$('vo-attivita').options].some(o => o.value === attivita)) { $('vo-attivita').value = attivita; aggiornaPeso(); }
            disegnaGriglia();
            $('vo-griglia').scrollIntoView({ block: 'start' });
        }));
    }

    function apriGriglia() {
        const s = sceltaCorrente();
        if (!s) return;
        stato.scelta = s;
        disegnaGriglia();
    }

    function propostaDa(punteggi) {
        if (!punteggi.every(x => Number.isInteger(x))) return null;
        return Math.max(1, V.mezzoVoto(punteggi.reduce((a, b) => a + b, 0) / 25 * 10));
    }

    function disegnaGriglia() {
        const s = stato.scelta, rubrica = R.rubrics[$('vo-rubrica').value];
        const classe = stato.classi.find(c => c.sigla === s.classe);
        const gia = stato.voti.filter(v => v.attivita === s.attivita && v.data === s.data);
        const codici = [...new Set([...(classe?.alunni || []).map(a => a.codice), ...gia.map(v => v.codice)])].sort();
        stato.righe = new Map(codici.map(c => [c, gia.find(v => v.codice === c) || null]));
        $('vo-griglia').innerHTML = `<div class="vo-intesta"><div><h4>${h(s.titolo)}</h4>
              <p>${h(s.classe)} · ${h(new Date(s.data + 'T12:00').toLocaleDateString('it-IT'))} · ${h(descrivi({ ...s, livello: stato.pesi.soglie.find(x => x.peso === s.peso).nome }))}</p>
              <p class="val-muted">Rubrica «${h(rubrica.title)}»: ${rubrica.criteria.map((c, i) => `<strong>${i + 1}</strong> ${h(c.title)}`).join(' · ')}. Dal totale su 25 nasce il voto proposto in decimi: confermalo o cambialo. Ogni riga si salva da sola.</p></div></div>
            <div class="vo-righe" role="list">${codici.map(c => riga(c, stato.righe.get(c), rubrica)).join('')}</div>
            <form id="vo-aggiungi" class="vo-aggiungi"><label for="vo-nuovo">Alunno non in elenco (codice)</label><input id="vo-nuovo" maxlength="60" placeholder="Es. rossim"><button class="val-btn" type="submit">Aggiungi</button></form>`;
        $('vo-aggiungi').addEventListener('submit', e => {
            e.preventDefault();
            const c = $('vo-nuovo').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (c.length < 2 || stato.righe.has(c)) { avviso(c.length < 2 ? 'Scrivi il codice dell’alunno.' : 'Questo alunno è già in elenco.', true); return; }
            stato.righe.set(c, null);
            $('vo-griglia').querySelector('.vo-righe').insertAdjacentHTML('beforeend', riga(c, null, rubrica));
            $('vo-nuovo').value = '';
        });
        avviso(`${codici.length} alunni. Compila la rubrica: il voto proposto compare da solo.`);
    }

    function riga(codice, v, rubrica) {
        const p = v?.punteggi || [null, null, null, null, null];
        const voto = v?.voto != null ? V.testoVoto(Number(v.voto)) : '';
        return `<div class="vo-riga" role="listitem" data-codice="${h(codice)}">
            <strong class="vo-codice">${h(codice.toLowerCase())}</strong>
            <div class="vo-punti">${rubrica.criteria.map((c, i) => `<label title="${h(c.title)}"><span>${i + 1}</span><select data-punto="${i}" aria-label="${h(codice.toLowerCase())} · ${h(c.title)}">
                <option value="">–</option>${[1, 2, 3, 4, 5].map(n => `<option${p[i] === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div>
            <span class="vo-proposta" data-proposta>${p.every(Number.isInteger) ? 'proposta ' + V.testoVoto(propostaDa(p)) : ''}</span>
            <label class="vo-voto"><span>Voto</span><input data-voto inputmode="decimal" maxlength="5" value="${h(voto)}" placeholder="—" aria-label="Voto di ${h(codice.toLowerCase())}"></label>
            <input class="vo-commento" data-commento maxlength="400" value="${h(v?.commento || '')}" placeholder="Nota (facoltativa)" aria-label="Nota per ${h(codice.toLowerCase())}">
            <span class="vo-esito" data-esito>${v ? 'salvato' : ''}</span>
            ${v ? `<button type="button" class="val-link" data-annulla="${h(v.id)}">Togli</button>` : ''}
        </div>`;
    }

    radice.addEventListener('change', e => {
        const r = e.target.closest('.vo-riga');
        if (!r) return;
        if (e.target.matches('[data-punto]')) {
            const p = [...r.querySelectorAll('[data-punto]')].map(s => s.value ? Number(s.value) : null);
            const prop = propostaDa(p);
            r.querySelector('[data-proposta]').textContent = prop ? 'proposta ' + V.testoVoto(prop) : '';
            const voto = r.querySelector('[data-voto]');
            if (prop && !voto.dataset.toccato) voto.value = V.testoVoto(prop);
        }
        programma(r);
    });
    radice.addEventListener('input', e => {
        if (e.target.matches('[data-voto]')) e.target.dataset.toccato = '1';
        const r = e.target.closest('.vo-riga');
        if (r && e.target.matches('[data-voto], [data-commento]')) programma(r);
    });
    radice.addEventListener('click', async e => {
        const b = e.target.closest('[data-annulla]');
        if (!b) return;
        const r = b.closest('.vo-riga');
        if (!confirm(`Togliere il voto di ${r.dataset.codice.toLowerCase()} per questa attività?`)) return;
        try {
            await chiama('valutazioni_laboratorio_annulla', { p_id: b.dataset.annulla });
            r.querySelectorAll('select').forEach(s => { s.value = ''; });
            r.querySelector('[data-voto]').value = '';
            r.querySelector('[data-proposta]').textContent = '';
            r.querySelector('[data-esito]').textContent = 'voto tolto';
            b.remove();
            caricaElenco();
        } catch (err) { r.querySelector('[data-esito]').textContent = err.message || 'non riuscito'; }
    });

    function programma(r) {
        clearTimeout(stato.timer.get(r.dataset.codice));
        r.querySelector('[data-esito]').textContent = 'da salvare…';
        stato.timer.set(r.dataset.codice, setTimeout(() => salva(r), 700));
    }

    async function salva(r) {
        const esito = r.querySelector('[data-esito]');
        const votoTesto = r.querySelector('[data-voto]').value.trim();
        if (votoTesto && V.votoNumero(votoTesto) === null) { esito.textContent = 'voto da 1 a 10'; return; }
        const punteggi = [...r.querySelectorAll('[data-punto]')].map(s => s.value ? Number(s.value) : null);
        const s = stato.scelta;
        try {
            const v = await chiama('valutazioni_laboratorio_salva', { p_voce: {
                school_year: stato.anno, classe: s.classe, codice: r.dataset.codice, attivita: s.attivita, titolo: s.titolo,
                peso: s.peso, competenze: s.competenze, data: s.data, voto: votoTesto ? String(V.votoNumero(votoTesto)) : '',
                punteggi: punteggi.every(Number.isInteger) ? punteggi : null, commento: r.querySelector('[data-commento]').value.trim() } });
            esito.textContent = `salvato alle ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
            if (!r.querySelector('[data-annulla]')) r.insertAdjacentHTML('beforeend', `<button type="button" class="val-link" data-annulla="${h(v.id)}">Togli</button>`);
            const i = stato.voti.findIndex(x => x.id === v.id);
            if (i >= 0) stato.voti[i] = v; else stato.voti.push(v);
        } catch (err) {
            esito.textContent = err.hint === 'voto' ? 'voto da 1 a 10' : `non salvato: ${D.messaggioErrore(err)}`;
        }
    }

    if (D.attivo()) avvia(); else mostraAccesso();
})();
