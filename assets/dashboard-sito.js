/* Dashboard del sito: stato delle UDA, indice e istruzioni. I dati arrivano da api/cruscotto.php con la sessione docente. */
(function () {
    const $ = id => document.getElementById(id);
    const I = window.MOIstruzioni;
    const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const PARTI = [['teoria', 'Teoria'], ['esercizi', 'Auto\u00adapprendimento'], ['laboratorio', 'Laboratorio'], ['verifica', 'Verifica']];
    const STATI = { ok: 'c’è', manca: 'manca', rivedere: 'da rivedere', condivisa: 'in comune', facoltativa: 'se serve' };
    let D, compiti, perId = {}, filtro = { vista: 'fare', classe: '', solo: true, testo: '' };

    function el(tag, attr, ...figli) {
        const n = document.createElement(tag);
        for (const [k, v] of Object.entries(attr || {})) {
            if (k === 'click') n.addEventListener('click', v);
            else if (v === true) n.setAttribute(k, '');
            else if (v !== false && v != null) n.setAttribute(k, v);
        }
        n.append(...figli.flat().filter(f => f != null && f !== false));
        return n;
    }
    const pagina = (file, testo) => el('a', { href: encodeURI(file), target: '_blank', rel: 'noopener' }, testo);
    const semplice = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const mancanti = u => ['teoria', 'esercizi'].filter(p => ['manca', 'rivedere'].includes(u.parti[p].stato));
    const puntiDi = u => D.punti.filter(p => p.uda === u.id);
    const daFare = u => mancanti(u).length > 0 || puntiDi(u).length > 0;

    function inCorso(periodo) {
        const p = semplice(periodo);
        if (p.includes('anno')) return true;
        const mesi = MESI.map((m, i) => [p.indexOf(m), i]).filter(([k]) => k >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]);
        if (!mesi.length) return false;
        const s = m => (m + 4) % 12, ora = s(new Date().getMonth());
        return ora >= s(mesi[0]) && ora <= s(mesi[mesi.length - 1]);
    }

    function mostra(titolo, testo) {
        $('ds-dialogo-titolo').textContent = titolo;
        $('ds-testo').value = testo;
        $('ds-copiato').textContent = '';
        $('ds-dialogo').showModal();
        $('ds-testo').scrollTop = 0;
        $('ds-copia').focus();
    }

    async function copia() {
        const t = $('ds-testo');
        let ok = false;
        try { await navigator.clipboard.writeText(t.value); ok = true; } catch {
            t.focus(); t.select();
            try { ok = document.execCommand('copy'); } catch { }
        }
        $('ds-copiato').textContent = ok ? 'Copiata: ora incollala all’assistente.' : 'Copia non riuscita: seleziona il testo e copialo a mano.';
    }

    function casella(u, [chiave, nome]) {
        const p = u.parti[chiave];
        const testo = [el('strong', {}, nome), el('span', {}, STATI[p.stato])];
        if (p.stato === 'ok') return el('a', { class: 'ds-parte ok', href: encodeURI(p.pagine[0]), target: '_blank', rel: 'noopener', title: 'Apri la pagina' }, ...testo);
        return el('button', {
            type: 'button', class: 'ds-parte ' + p.stato, title: 'Prepara l’istruzione',
            click: () => mostra(`${nome.replace('\u00ad', '')} · UDA ${u.n} di ${I.CLASSE[u.id.split('-')[0]]}`, I.perParte(u, chiave, compiti))
        }, ...testo);
    }

    const punto = p => el('li', {},
        el('button', { type: 'button', class: 'ds-punto', click: () => mostra(p.titolo, I.perPunto(p, perId[p.uda], compiti)) },
            el('strong', {}, p.titolo), el('span', {}, p.cosa),
            compiti.valido && p.assegnata && el('em', {}, `Pagina assegnata: si corregge dopo il ${I.data(compiti.scadenza)}`)));

    function riga(u) {
        const m = mancanti(u), punti = puntiDi(u);
        return el('article', { class: 'ds-uda', id: 'uda-' + u.id },
            el('div', { class: 'ds-capo' },
                el('span', { class: 'ds-num ' + livello(u), 'aria-hidden': 'true' }, String(u.n)),
                el('div', {}, el('h4', {}, `UDA ${u.n}. ${u.titolo}`),
                    el('p', {}, u.periodo + (u.ore ? ' · ' + u.ore : ''), inCorso(u.periodo) && el('b', { class: 'ds-ora' }, 'in questo periodo')))),
            el('div', { class: 'ds-parti' }, PARTI.map(p => casella(u, p))),
            u.versioniMancanti.length > 0 && el('button', {
                type: 'button', class: 'ds-versioni',
                click: () => mostra(`Versioni · UDA ${u.n} di ${I.CLASSE[u.id.split('-')[0]]}`, I.perVersioni(u, compiti))
            }, `Autoapprendimento senza versione ${u.versioniMancanti.map(v => I.VERSIONI[v]).join(' e ')}`),
            punti.length > 0 && el('ul', { class: 'ds-punti' }, punti.map(punto)),
            el('details', { open: filtro.vista === 'indice' },
                el('summary', {}, u.materiali.length ? `Materiali (${u.materiali.length})` : 'Nessun materiale'),
                u.materiali.length > 0 && el('ul', { class: 'ds-materiali' }, u.materiali.map(x => el('li', {}, pagina(x.file, x.titolo), ' ',
                    el('small', {}, [x.tipo, x.note && x.note + ' note', x.assegnata && compiti.valido && 'compito assegnato', !x.online && 'non pubblicato'].filter(Boolean).join(' · ')))))),
            m.length > 1 && el('button', { type: 'button', class: 'docente-button', click: () => mostra(`UDA ${u.n} di ${I.CLASSE[u.id.split('-')[0]]}: istruzione completa`, I.perUda(u, m, compiti)) }, 'Istruzione per tutta la UDA'));
    }

    function livello(u) {
        const m = mancanti(u);
        return m.length === 2 && u.parti.teoria.stato === 'manca' ? 'vuota' : m.length ? 'parziale' : 'piena';
    }

    function mappa() {
        return el('div', { class: 'ds-mappa', role: 'group', 'aria-label': 'Mappa delle UDA' }, D.classi.map(c => el('div', { class: 'ds-riga' },
            el('b', {}, c.nome), el('div', {}, c.uda.map(u => el('button', {
                type: 'button', class: 'ds-num ' + livello(u), title: `UDA ${u.n}. ${u.titolo}`,
                'aria-label': `${c.nome}, UDA ${u.n}, ${u.titolo}: ${{ vuota: 'mancano teoria ed esercizi', parziale: 'manca una parte', piena: 'teoria ed esercizi presenti' }[livello(u)]}`,
                click: () => { filtro = { vista: 'fare', classe: c.id, solo: false, testo: '' }; disegna(); const x = $('uda-' + u.id); x.scrollIntoView({ block: 'start' }); x.setAttribute('tabindex', '-1'); x.focus({ preventScroll: true }); }
            }, String(u.n)))))));
    }

    const voce = x => el('li', {}, pagina(x.file, x.titolo), ' ', el('small', {}, x.file));
    const gruppo = (titolo, voci) => voci.length > 0 && el('section', { class: 'ds-gruppo' }, el('h3', {}, titolo), el('ul', { class: 'ds-voci' }, voci.map(voce)));

    function corpo() {
        const q = semplice(filtro.testo.trim());
        const cerca = (...t) => !q || semplice(t.join(' ')).includes(q);
        const nodi = [];
        if (filtro.vista === 'interventi') {
            return [el('ul', { class: 'ds-interventi' }, D.interventi.filter(x => cerca(x.testo, x.chi)).map(x => el('li', {}, el('strong', {}, `${I.data(x.data)} · ${x.chi}`), el('p', {}, x.testo))))];
        }
        if (filtro.vista === 'indice' && !filtro.classe) nodi.push(gruppo('Pagine principali', D.indice.principali.filter(x => cerca(x.titolo, x.file))));
        for (const c of D.classi) {
            if (filtro.classe && filtro.classe !== c.id) continue;
            const uda = c.uda.filter(u => (filtro.vista === 'indice' || !filtro.solo || daFare(u))
                && cerca('uda ' + u.n, u.titolo, u.periodo, c.nome, ...u.materiali.map(m => m.titolo + ' ' + m.file), ...puntiDi(u).map(p => p.titolo)));
            if (uda.length) nodi.push(el('section', { class: 'ds-gruppo' }, el('h3', {}, c.nome), uda.map(riga)));
        }
        if (!filtro.classe) {
            if (filtro.vista === 'indice') nodi.push(gruppo('Materiali fuori dalle UDA', D.indice.fuori.filter(x => cerca(x.titolo, x.file))),
                gruppo('Altre pagine, non elencate fra i materiali', D.indice.altre.filter(x => cerca(x.titolo, x.file))));
            else {
                const r = D.rotti.filter(x => cerca(x.da, x.a));
                if (r.length) nodi.push(el('section', { class: 'ds-gruppo' }, el('h3', {}, 'Collegamenti che non funzionano'), el('ul', { class: 'ds-punti' }, r.map(x => el('li', {},
                    el('button', { type: 'button', class: 'ds-punto', click: () => mostra('Collegamento da correggere', I.perCollegamento(x)) }, el('strong', {}, x.a), el('span', {}, 'Nella pagina ' + x.da)))))));
            }
        }
        const pieni = nodi.filter(Boolean);
        return pieni.length ? pieni : [el('p', { class: 'ds-vuoto' }, q ? 'Nessun risultato: prova con un’altra parola.' : 'Qui non manca niente.')];
    }

    function aggiornaCorpo() { $('ds-corpo').replaceChildren(...corpo()); }

    function disegna() {
        const uda = D.classi.flatMap(c => c.uda);
        const conta = (p, ...s) => uda.filter(u => s.includes(u.parti[p].stato)).length;
        const numero = (n, t) => el('li', {}, el('b', {}, String(n)), el('span', {}, t));
        const bottone = (v, t) => el('button', { type: 'button', 'aria-pressed': String(filtro.vista === v), click: () => { filtro.vista = v; disegna(); } }, t);
        const scelta = el('select', { id: 'ds-classe' }, el('option', { value: '' }, 'Tutte le classi'), D.classi.map(c => el('option', { value: c.id, selected: filtro.classe === c.id }, c.nome)));
        scelta.addEventListener('change', () => { filtro.classe = scelta.value; aggiornaCorpo(); });
        const testo = el('input', { type: 'search', id: 'ds-cerca', value: filtro.testo, placeholder: 'Titolo, tema o file' });
        testo.addEventListener('input', () => { filtro.testo = testo.value; aggiornaCorpo(); });
        const solo = el('input', { type: 'checkbox', id: 'ds-solo', checked: filtro.solo });
        solo.addEventListener('change', () => { filtro.solo = solo.checked; aggiornaCorpo(); });
        $('ds-contenuto').replaceChildren(
            el('div', { class: 'ds-testa' },
                el('div', {},
                    el('ul', { class: 'ds-numeri' },
                        numero(conta('teoria', 'manca', 'rivedere'), 'teorie da scrivere o rivedere'),
                        numero(conta('esercizi', 'manca'), 'pagine di autoapprendimento da creare'),
                        numero(D.punti.length + D.rotti.length, 'punti da correggere')),
                    el('p', {}, 'Tocca un numero per andare alla UDA. Poi tocca quello che manca: si apre l’istruzione da copiare per l’assistente.'),
                    el('p', { class: 'ds-data' }, `Situazione alla pubblicazione del ${new Date(D.aggiornato).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}. Si ricalcola a ogni pubblicazione.`)),
                mappa()),
            el('ul', { class: 'ds-legenda' }, [['piena', 'teoria ed esercizi presenti'], ['parziale', 'manca una parte'], ['vuota', 'mancano teoria ed esercizi']].map(([c, t]) => el('li', {}, el('span', { class: 'ds-num ' + c, 'aria-hidden': 'true' }), t))),
            el('div', { class: 'docente-views ds-viste', role: 'group', 'aria-label': 'Viste' }, bottone('fare', 'Da completare'), bottone('indice', 'Indice del sito'), bottone('interventi', 'Ultimi interventi')),
            el('div', { class: 'ds-filtri' },
                filtro.vista !== 'interventi' && el('div', {}, el('label', { for: 'ds-classe' }, 'Classe'), scelta),
                el('div', {}, el('label', { for: 'ds-cerca' }, 'Cerca'), testo),
                filtro.vista === 'fare' && el('label', { class: 'ds-solo', for: 'ds-solo' }, solo, 'Solo UDA con qualcosa da fare')),
            el('div', { id: 'ds-corpo' }, corpo()));
    }

    function chiediAccesso(messaggio) {
        $('ds-contenuto').hidden = true;
        $('docente-auth-overlay').hidden = false;
        $('ds-stato').textContent = messaggio || '';
    }

    async function carica() {
        if (!window.MODocente.attivo()) return chiediAccesso();
        $('docente-auth-overlay').hidden = true;
        $('ds-stato').textContent = 'Caricamento…';
        let token = null;
        try { token = JSON.parse(localStorage.getItem('mo:docente-token')).token; } catch { }
        try {
            const r = await fetch('api/cruscotto.php', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: token }) });
            if (r.status === 401) return chiediAccesso('Sessione docente scaduta: accedi di nuovo.');
            if (!r.ok) throw new Error('HTTP ' + r.status);
            D = await r.json();
        } catch {
            $('ds-stato').replaceChildren('La dashboard non si è caricata. ', el('button', { type: 'button', class: 'docente-button', click: carica }, 'Riprova'));
            return;
        }
        perId = Object.fromEntries(D.classi.flatMap(c => c.uda.map(u => [u.id, u])));
        const oggi = new Date(), iso = [oggi.getFullYear(), String(oggi.getMonth() + 1).padStart(2, '0'), String(oggi.getDate()).padStart(2, '0')].join('-');
        compiti = { ...D.compiti, valido: D.compiti.attivo && D.compiti.scadenza >= iso };
        $('ds-stato').textContent = '';
        $('ds-contenuto').hidden = false;
        disegna();
    }

    $('ds-accesso').addEventListener('submit', async e => {
        e.preventDefault();
        const campo = $('ds-password');
        $('ds-stato').textContent = 'Accesso in corso…';
        try { await window.MODocente.accedi(campo.value); campo.value = ''; carica(); }
        catch (errore) { campo.value = ''; $('ds-stato').textContent = window.MODocente.messaggioErrore(errore); campo.focus(); }
    });
    $('ds-copia').addEventListener('click', copia);
    $('ds-chiudi').addEventListener('click', () => $('ds-dialogo').close());
    carica();
})();
