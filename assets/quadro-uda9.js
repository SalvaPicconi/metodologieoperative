// La guida dà l'ordine e le consegne. La scheda dà i nomi dei campi, anche quelli storici.
const $ = id => document.getElementById('q9-' + id);
const dialog = document.getElementById('quadro-uda9');
const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const sigla = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const valore = (r, k) => String(r.data[k] ?? '').trim();
const ora = date => new Date(date).toLocaleTimeString('it-IT', {timeZone:'Europe/Rome'});
const rpc = (name, args) => window.MODocente.chiama(name, args);
const chiave = 'compito-anzianita-societa-welfare';
const intervallo = 15000;
let schema, sessione;
async function leggiSchema() {
    const [guida, risposta] = await Promise.all([
        window.MODocente.chiamaFunzione('uda9-lezione', {vista:'docente'}),
        fetch('materiali/quinto/anzianita-societa-welfare-studente.html', {cache:'no-cache'})
    ]);
    if (guida?.vista !== 'docente' || !guida.html || !risposta.ok) throw Error('Lezione non disponibile');
    const lim = new DOMParser().parseFromString(guida.html, 'text/html');
    const scheda = new DOMParser().parseFromString(await risposta.text(), 'text/html');
    const attivita = [], note = [];
    lim.querySelectorAll('.slide:not(.study-only)').forEach((slide, i) => {
        const numero = i + 1;
        const titolo = slide.querySelector('h1,h2').textContent.trim();
        const libero = scheda.querySelector(`[data-note="${CSS.escape(slide.id)}"] textarea`);
        if (libero) note.push({id:libero.id, numero, titolo});
        const pannello = slide.querySelector('.pause,.task');
        if (!pannello) return;
        const campi = [];
        for (const slot of slide.querySelectorAll('[data-exercise-slot]')) {
            const gruppo = scheda.querySelector(`[data-exercise="${CSS.escape(slot.dataset.exerciseSlot)}"]`);
            const domanda = slot.parentElement.querySelector('p').textContent;
            for (const input of gruppo.querySelectorAll('input,textarea,select')) {
                const nome = gruppo.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent ||
                    slot.parentElement.querySelector('h3')?.textContent || '';
                campi.push({id:input.id, nome, domanda, scelta:input.tagName === 'SELECT'});
            }
        }
        const tipo = pannello.classList.contains('guided') ? 'appunti' : pannello.classList.contains('task') ? 'caso' : 'pausa';
        const label = pannello.dataset.cue || pannello.querySelector('b').textContent;
        const nome = label.split(' · ')[0];
        attivita.push({numero,titolo,campi,tipo,label,nome,breve:nome.replace('Pausa ','P').replace('Appunti ','A')});
    });
    if (!attivita.length || attivita.some(a => !a.campi.length)) throw Error('Scheda incompleta');
    return {attivita, note};
}

function pulisci() {
    if (sessione) clearInterval(sessione.timer);
    sessione = null;
    schema = null;
    for (const id of ['body','stats','message','time','pupil','step','class']) $(id).replaceChildren();
    $('content').hidden = true;
    dialog.classList.remove('q9-compact','q9-aggregate');
    $('compact').setAttribute('aria-pressed','false');
}

function scaduta(s) {
    if (sessione !== s) return;
    dialog.close();
    pulisci();
    s.logout();
}

export function apriQuadro(anno, classi, classe, logout) {
    pulisci();
    $('compact').textContent = 'Griglia compatta';
    const s = sessione = {anno, logout, auto:true, lim:false, versione:0, righe:[], cache:new Map(), vista:'griglia'};
    $('year').textContent = 'Quinta · UDA 9 · ' + anno + '/' + (Number(anno)+1);
    $('class').add(new Option('Scegli la quinta',''));
    function aggiungiClassi(lista) {
        const nuove = new Set(lista.map(sigla).filter(c => /^5[A-Z]{1,4}$/.test(c)));
        for (const c of [...nuove].sort()) if (![...$('class').options].some(o => o.value === c)) $('class').add(new Option(c,c));
    }
    aggiungiClassi(classi);
    if (/^5[A-Z]{1,4}$/.test(sigla(classe))) $('class').value = sigla(classe);
    $('class').onchange = cambiaClasse;
    $('refresh').onclick = () => aggiorna(s, true);
    $('auto').onclick = () => {
        s.auto = !s.auto;
        controlli(s);
        if (s.auto) aggiorna(s);
    };
    $('compact').onclick = () => {
        s.compact = !s.compact;
        vista('griglia');
        dialog.scrollTop = 0;
    };
    $('lim').onclick = () => {
        s.lim = !s.lim;
        if (s.lim && s.vista === 'alunno') s.vista = 'griglia';
        controlli(s);
        disegna(s);
    };
    $('grid').onclick = () => vista('griglia');
    $('step').onchange = () => vista($('step').value ? 'attivita' : 'griglia', $('step').value);
    $('pupil').onchange = () => vista($('pupil').value ? 'alunno' : 'griglia', $('pupil').value);
    $('body').onclick = e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.pupil && !s.lim) vista('alunno', b.dataset.pupil, b.dataset.slide);
        else if (b.dataset.slide) vista('attivita', b.dataset.slide);
    };
    function vista(tipo, id, numero) {
        s.vista = tipo;
        s.id = id;
        disegna(s);
        const target = numero ? $('body').querySelector('#q9-riga-' + Number(numero)) : $('body');
        target?.scrollIntoView({block:'nearest'});
        target?.focus({preventScroll:true});
    }
    function cambiaClasse() {
        s.versione++;
        s.busy = false;
        s.classe = $('class').value;
        s.cache.clear();
        s.roster = null;
        s.righe = [];
        s.vista = 'griglia';
        $('content').hidden = true;
        $('time').textContent = '';
        $('body').replaceChildren();
        $('pupil').replaceChildren();
        $('message').textContent = s.classe ? 'Leggo i salvataggi…' : 'Scegli la classe per leggere i lavori.';
        aggiorna(s,true);
    }
    s.aggiungiClassi = aggiungiClassi;
    controlli(s);
    dialog.showModal();
    cambiaClasse();
    s.timer = setInterval(() => {
        if (!window.MODocente.attivo()) return scaduta(s);
        if (s.auto && !document.hidden) aggiorna(s);
    },intervallo);
}
dialog.addEventListener('close', () => { if (!dialog.open) pulisci(); });
window.addEventListener('pagehide', () => { dialog.close(); pulisci(); });
document.addEventListener('visibilitychange', () => {
    if (document.hidden || !sessione) return;
    if (!window.MODocente.attivo()) scaduta(sessione);
    else if (sessione.auto) aggiorna(sessione);
});
window.addEventListener('storage', e => {
    if (sessione && (e.key === 'mo:docente-token' || !e.key)) scaduta(sessione);
});

function controlli(s) {
    $('auto').textContent = s.auto ? 'Auto · 15 s  Ⅱ' : 'Riprendi ogni 15 s';
    $('auto').title = s.auto ? 'Sospendi gli aggiornamenti' : 'Riattiva gli aggiornamenti';
    $('auto').setAttribute('aria-label', $('auto').title + ' ogni 15 secondi');
    $('auto').setAttribute('aria-pressed', String(s.auto));
    $('lim').setAttribute('aria-pressed', String(s.lim));
    $('lim').textContent = s.lim ? 'Torna alla vista riservata' : 'Solo totali per la LIM';
    $('pupil-label').hidden = s.lim;
    $('compact').hidden = s.lim;
    dialog.classList.toggle('q9-aggregate',s.lim);
}

// L'indice della singola scheda non risente del limite dei 1000 lavori del cruscotto.
// Dopo il primo caricamento leggiamo solo le risposte modificate.
async function aggiorna(s, manuale=false) {
    if (s !== sessione || s.busy || !dialog.open) return;
    if (!window.MODocente.attivo()) return scaduta(s);
    const v = s.versione;
    const attuale = () => s === sessione && s.versione === v && dialog.open;
    s.busy = true;
    $('refresh').disabled = true;
    try {
        const [indice, modello] = await Promise.all([
            rpc('verifiche_docente_elaborati',{p_chiave:chiave}),
            schema || leggiSchema()
        ]);
        if (!attuale()) return;
        schema = modello;
        const anno = indice.filter(r => String(r.school_year) === s.anno);
        s.aggiungiClassi(anno.map(r => r.class_code));
        if (!s.classe) {
            if ($('class').options.length !== 2) {
                $('message').textContent = $('class').options.length === 1 ? 'Nessuna quinta con lavori in questo anno scolastico.' : 'Scegli la classe per leggere i lavori.';
                return;
            }
            s.classe = $('class').value = $('class').options[1].value;
        }
        if (!s.roster || manuale || Date.now()-s.lettoElenco > 120000) {
            const elenco = await rpc('alunni_docente_classe',{p_school_year:Number(s.anno), p_sigla:s.classe});
            if (!attuale()) return;
            s.roster = elenco.alunni;
            s.lettoElenco = Date.now();
        }
        const codici = new Map(), alunni = new Map();
        for (const a of s.roster) {
            const codice = sigla(a.codice);
            if (!codice) continue;
            alunni.set(codice,{codice,data:{}});
            codici.set(s.classe + '/' + codice,codice);
            for (const variante of a.varianti || []) if (variante.stato === 'unita') {
                codici.set(sigla(variante.classe) + '/' + sigla(variante.codice),codice);
            }
        }
        for (const r of anno) {
            const classe = sigla(r.class_code), raw = sigla(r.student_code);
            const codice = codici.get(classe + '/' + raw) || (classe === s.classe ? raw : '');
            if (!codice) continue;
            const precedente = alunni.get(codice);
            if (!precedente?.id || Date.parse(r.updated_at) > Date.parse(precedente.updated_at)) {
                alunni.set(codice,{...r,codice});
            }
        }
        const righe = [...alunni.values()].sort((a,b) => a.codice.localeCompare(b.codice,'it',{numeric:true}));
        const cache = new Map();
        for (let i=0; i<righe.length; i+=4) {
            if (!attuale()) return;
            await Promise.all(righe.slice(i,i+4).filter(r=>r.id).map(async r => {
                const prima = s.cache.get(r.id);
                const dati = prima && prima.updated_at === r.updated_at ? prima.data :
                    await rpc('progress_docente_dettaglio',{p_id:r.id});
                if (!dati) throw Error('Dettaglio non disponibile');
                r.data = typeof dati === 'string' ? JSON.parse(dati) : dati;
                cache.set(r.id,r);
            }));
        }
        if (!attuale()) return;
        if (!window.MODocente.attivo()) return scaduta(s);
        const firma = JSON.stringify(righe.map(r=>[r.codice,r.id,r.updated_at]));
        s.cache = cache;
        s.righe = righe;
        $('message').textContent = righe.length ? '' : 'Nessun alunno registrato per questa classe.';
        $('time').textContent = 'Controllato alle ' + ora(Date.now());
        if (manuale || s.firma !== firma || $('content').hidden) disegna(s);
        s.firma = firma;
    } catch (e) {
        if (!attuale()) return;
        if (e.code === '42501' || !window.MODocente.attivo()) return scaduta(s);
        $('message').textContent = 'Aggiornamento non riuscito. ' + (s.righe.length ? 'Restano visibili gli ultimi dati letti. ' : '') + 'Riprova con «Aggiorna ora».';
    } finally {
        if (attuale()) { s.busy = false; $('refresh').disabled = false; }
    }
}

function stato(r,a) {
    const n = a.campi.filter(c=>valore(r,c.id)).length;
    return n === a.campi.length ? 'completa' : n ? 'parziale' : 'vuota';
}
const tot = (s,a,tipo='completa') => s.righe.filter(r=>stato(r,a) === tipo).length;
const tempo = r => r.updated_at ? new Date(r.updated_at).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Europe/Rome'}) : 'Mai';
const libere = r => schema.note.filter(n=>valore(r,n.id));
const titolo = a => 'Slide ' + a.numero + ' · ' + a.nome + ' · ' + a.titolo;
function disegna(s) {
    $('content').hidden = !s.righe.length;
    if (!s.righe.length) return;
    const att = schema.attivita, n = s.righe.length;
    const conta = tipo => s.righe.filter(r=>att.filter(a=>a.tipo===tipo).every(a=>stato(r,a)==='completa')).length;
    const conDati = s.righe.filter(r=>libere(r).length || att.some(a=>stato(r,a)!=='vuota')).length;
    $('stats').innerHTML = [[conDati+'/'+n,'Con risposte o appunti'],[n-conDati,'Senza risposte né appunti'],[conta('pausa'),'8 pause compilate'],[conta('appunti'),'4 appunti guidati compilati'],[conta('caso'),'Caso di Maria completo']]
        .map(([numero,testo])=>`<div><b>${numero}</b>${testo}</div>`).join('');
    const a = att.find(a=>String(a.numero)===s.id);
    const r = s.righe.find(r=>r.codice===s.id);
    if ((s.vista==='alunno' && !r) || (s.vista==='attivita' && !a)) s.vista='griglia';
    const compatta = Boolean(s.compact && !s.lim && s.vista==='griglia');
    dialog.classList.toggle('q9-compact',compatta);
    $('compact').setAttribute('aria-pressed',String(compatta));
    $('compact').textContent = compatta ? 'Espandi griglia' : 'Griglia compatta';
    $('grid').setAttribute('aria-pressed',String(s.vista==='griglia'));
    $('step').replaceChildren(new Option('Scegli una slide',''),...att.map(a=>new Option(titolo(a),a.numero)));
    $('step').value = s.vista==='attivita' ? s.id : '';
    $('pupil').replaceChildren(new Option('Scegli un alunno',''),...(s.lim ? [] : s.righe.map(r=>new Option(r.codice,r.codice))));
    $('pupil').value = s.vista==='alunno' ? s.id : '';
    const box = $('body'), sc = box.querySelector('.q9-scroll');
    const focus = box.contains(document.activeElement) ? document.activeElement.dataset : null;
    box.tabIndex = -1;
    box.innerHTML = s.vista==='attivita' ? confronto(s,a) : s.vista==='alunno' ? quaderno(r) : griglia(s);
    const scroll = box.querySelector('.q9-scroll');
    if (sc && scroll) { scroll.scrollTop=sc.scrollTop; scroll.scrollLeft=sc.scrollLeft; }
    if (focus) [...box.querySelectorAll('button')].find(b=>b.dataset.pupil===focus.pupil && b.dataset.slide===focus.slide)?.focus({preventScroll:true});
}

function griglia(s) {
    const att = schema.attivita, n = s.righe.length;
    if (s.lim) return '<h3>Attività compilate dalla classe</h3><div class="q9-cards">' + att.map(a =>
        `<button data-slide="${a.numero}">${esc(titolo(a))}<strong>${tot(s,a)} su ${n}</strong><progress value="${tot(s,a)}" max="${n}"></progress></button>`).join('') + '</div>';
    return `<p class="q9-help">Seleziona una colonna per confrontare le risposte o un codice per leggere il quaderno.
        <strong>P</strong> = pausa · <strong>A</strong> = appunti guidati · <strong>✓</strong> = compilata · <strong>–</strong> = vuota</p>
        <div class="q9-scroll" tabindex="0" role="region" aria-label="Avanzamento della classe">
        <table><thead><tr><th scope="col">Alunno</th>${att.map(a=>
            `<th scope="col"><button data-slide="${a.numero}" class="${a.tipo}" title="${esc(titolo(a))}" aria-label="${esc(titolo(a))}">${esc(a.breve)}<small>Slide ${a.numero}</small></button></th>`).join('')}
            <th scope="col">Appunti<br>liberi</th><th scope="col">Ultimo salvataggio</th></tr></thead>
        <tbody>${s.righe.map(r=>`<tr><th scope="row"><button data-pupil="${r.codice}">${r.codice}</button></th>
            ${att.map(a=>{
                const t = stato(r,a);
                const conteggio = a.campi.filter(c=>valore(r,c.id)).length + '/' + a.campi.length;
                const descr = esc(r.codice+' · '+titolo(a)+' · '+conteggio);
                return `<td><button class="${t}" data-pupil="${r.codice}" data-slide="${a.numero}" aria-label="${descr}" title="${descr}">${t==='completa'?'✓':t==='parziale'?conteggio:'–'}</button></td>`;
            }).join('')}<td>${libere(r).length}</td><td>${tempo(r)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Compilate</th>${att.map(a=>`<td>${tot(s,a)}/${n}</td>`).join('')}<td colspan="2"></td></tr></tfoot></table></div>`;
}

function risposta(r,c) {
    const testo = valore(r,c.id);
    return `<p>${c.nome ? '<strong>'+esc(c.nome)+'</strong> ' : ''}${testo ? esc(testo) : '<em>Risposta mancante</em>'}</p>`;
}
function confronto(s,a) {
    const n=s.righe.length, p=tot(s,a,'parziale'), v=tot(s,a,'vuota');
    const domande = [...new Set(a.campi.map(c=>c.domanda))];
    const distribuzione = a.campi.filter(c=>c.scelta && !s.lim).map(c=>{
        const gruppi = new Map();
        for (const r of s.righe) {
            const testo = valore(r,c.id);
            if (testo) gruppi.set(testo, (gruppi.get(testo)||0)+1);
        }
        // In proiezione si mostrano esclusivamente i conteggi, mai i testi salvati.
        return `<div class="q9-choice">${esc(c.nome)} ${[...gruppi].map(([testo,k])=>`<span>${esc(testo)} <b>× ${k}</b></span>`).join('')}</div>`;
    }).join('');
    return `<h3>${esc(titolo(a))}</h3>${domande.map(d=>'<p>'+esc(d)+'</p>').join('')}
        <div class="q9-counts"><strong>${n-p-v} su ${n} completi</strong> · ${p} parziali · ${v} senza risposta</div>
        ${s.lim ? '' : distribuzione+'<div class="q9-cards">'+s.righe.map(r=>
            `<article class="${stato(r,a)}"><button data-pupil="${r.codice}" data-slide="${a.numero}">${r.codice} →</button>
            ${a.campi.map(c=>risposta(r,c)).join('')}</article>`).join('')+'</div>'}`;
}
function quaderno(r) {
    const note = libere(r);
    return `<h3>Quaderno di ${r.codice}</h3><p>Ultimo salvataggio · ${tempo(r)}</p>
        <h4>Appunti liberi (${note.length})</h4>
        ${note.map(n=>`<article><b>Slide ${n.numero} · ${esc(n.titolo)}</b><p>${esc(valore(r,n.id))}</p></article>`).join('')}
        <h4>Attività in ordine di lezione</h4>
        ${schema.attivita.map(a=>`<article id="q9-riga-${a.numero}" tabindex="-1" class="${stato(r,a)}">
            <button data-slide="${a.numero}">${esc(titolo(a))} →</button>
            ${a.campi.map((c,i)=>(c.domanda===a.campi[i-1]?.domanda ? '' : '<p class="q9-help">'+esc(c.domanda)+'</p>')+risposta(r,c)).join('')}</article>`).join('')}`;
}
