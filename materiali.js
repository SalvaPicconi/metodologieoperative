// Script per caricare e visualizzare i materiali dal file JSON
const MATERIALI_JSON_URL = (() => {
    try {
        const currentScript = document.currentScript;
        if (currentScript) {
            const scriptUrl = new URL(currentScript.src, window.location.href);
            scriptUrl.pathname = scriptUrl.pathname.replace(/[^\/]+$/, 'materiali.json');
            scriptUrl.search = '';
            scriptUrl.hash = '';
            return scriptUrl.toString();
        }
    } catch (error) {
        console.warn('Impossibile determinare il percorso di materiali.json:', error);
    }
    return 'materiali.json';
})();

// Pagine che caricano i materiali: nome file → chiave in materiali.json
const CONFIGURAZIONI_PAGINE = {
    'biennio': 'biennio',
    'terzo': 'terzo',
    'quarto': 'quarto',
    'quinto': 'quinto',
    'laboratorio': 'laboratorio',
    'peer_tutoring': 'peer_tutoring',
    'compresenza': 'compresenza',
    'intelligenza-artificiale': 'ai'
};

// Categorie di materiale, nell'ordine in cui compaiono dentro un argomento
const TIPI = {
    laboratorio: { etichetta: '🧪 Laboratorio', bottone: 'Entra →' },
    teoria: { etichetta: '📖 Teoria', bottone: '📖 Studia' },
    download: { etichetta: '📄 Dispensa', bottone: '📥 Scarica' },
    interattivo: { etichetta: '🧠 Attività interattiva', bottone: '🚀 Apri attività' },
    autentico: { etichetta: '🧪 Compito di realtà', bottone: '🧪 Apri prova' }
};
const ORDINE_TIPI = ['laboratorio', 'teoria', 'download', 'interattivo', 'autentico'];

// Versioni differenziate: la semplificata è pensata per il sostegno
const LIVELLI = {
    intermedio: '🟡 Livello intermedio',
    semplificato: '🟢 Versione semplificata · sostegno'
};
const ORDINE_LIVELLI = ['', 'intermedio', 'semplificato'];

document.addEventListener('DOMContentLoaded', function () {
    const pagina = window.location.pathname.split('/').pop().replace('.html', '') || 'index';

    const chiave = CONFIGURAZIONI_PAGINE[pagina];
    if (chiave) {
        caricaMateriali(chiave);
    } else {
        costruisciIndicePagina();
    }
});

async function caricaMateriali(sezione, containerId = 'materiali-lista') {
    const container = document.getElementById(containerId);

    if (!container) {
        console.error('Container materiali non trovato');
        return;
    }

    container.innerHTML = '<div class="loading">Caricamento materiali in corso...</div>';

    try {
        const cacheBustParam = 'v=20261024';
        const response = await fetch(`${MATERIALI_JSON_URL}?${cacheBustParam}`, {
            cache: 'no-cache'
        });

        if (!response.ok) {
            throw new Error('Impossibile caricare i materiali');
        }

        const data = await response.json();
        await caricaCurricolo(cacheBustParam);
        const materiali = (data[sezione] || []).filter(m => m && m.file);
        const argomenti = (data.argomenti && data.argomenti[sezione]) || [];

        // Un percorso già presentato in pagina raccoglie qui anche i materiali aggiunti al suo argomento.
        const percorso = document.querySelector('[data-argomento-percorso]');
        const argomentoPercorso = percorso?.dataset.argomentoPercorso;
        if (percorso) {
            const fileGiaPresenti = new Set(
                [...percorso.querySelectorAll('ol a[href]')]
                    .map(link => link.getAttribute('href').split(/[?#]/)[0])
            );
            percorso.querySelector('[data-materiali-percorso]').innerHTML = materiali
                .filter(m => m.argomento === argomentoPercorso && !fileGiaPresenti.has(m.file))
                .map(renderCard).join('');
            const curricolo = percorso.querySelector('[data-curricolo-percorso]');
            curricolo.innerHTML = renderCurricolo(curricolo.dataset.curricoloPercorso);
        }
        if (ANNI[sezione]) {
            // Pagine d'anno: l'indice mostra una card per UDA, ogni UDA ha la sua sotto-pagina (?uda=…)
            if (renderAnnoPerUda(sezione, materiali, argomenti, container, percorso, argomentoPercorso)) return;
            costruisciIndicePagina();
            return;
        }
        const materialiCatalogo = argomentoPercorso
            ? materiali.filter(m => m.argomento !== argomentoPercorso)
            : materiali;
        container.innerHTML = renderSezione(materialiCatalogo, argomenti, container.dataset);
        // I blocchi nascono adesso: un link come biennio.html#arg-welfare va portato lì a mano
        const ancora = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (ancora && container.contains(ancora)) ancora.scrollIntoView();
    } catch (error) {
        console.error('Errore nel caricamento dei materiali:', error);
        container.innerHTML = `
            <div class="empty-state">
                <p>⚠️ Errore nel caricamento dei materiali.</p>
                <p style="margin-top: 1rem;">Riprova più tardi o contatta il docente.</p>
            </div>
        `;
    }

    costruisciIndicePagina();
}

// Collegamento al curricolo: l'indice file → UDA è generato da scripts/programmi.py
// a partire dai campi «materiali» delle UDA. Se manca, le schede restano come prima.
let CURRICOLO_MATERIALI = {};
const ANNO_BREVE = {
    'Primo anno': '1ª', 'Secondo anno': '2ª', 'Terzo anno': '3ª', 'Quarto anno': '4ª', 'Quinto anno': '5ª'
};

async function caricaCurricolo(cacheBustParam) {
    try {
        const url = MATERIALI_JSON_URL.replace(/materiali\.json$/, 'materiali-curricolo.json');
        const risposta = await fetch(`${url}?${cacheBustParam}`, { cache: 'no-cache' });
        if (!risposta.ok) return;
        const dati = await risposta.json();
        CURRICOLO_MATERIALI = dati.materiali || {};
    } catch (errore) {
        console.warn('Collegamento al curricolo non disponibile:', errore);
    }
}

function renderCurricolo(file) {
    // La stessa pagina può comparire con un'ancora (#…) o una variante (?versione=b).
    const voci = CURRICOLO_MATERIALI[file] || CURRICOLO_MATERIALI[String(file || '').split(/[?#]/)[0]];
    if (!voci || !voci.length) return '';
    const sigle = voci.map(v => `${ANNO_BREVE[v.anno] || v.anno} · UDA ${v.n}`);
    const sintesi = sigle.length > 3 ? `${sigle.slice(0, 3).join(', ')} e altre ${sigle.length - 3}` : sigle.join(', ');
    const dettagli = voci.map(v => {
        const abilita = (v.abilita || []).map(a => `<li>${escapeHtml(a)}</li>`).join('');
        const conoscenze = (v.conoscenze || []).length
            ? `<ul>${v.conoscenze.map(c => `<li>${escapeHtml(c)}</li>`).join('')}</ul>`
            : `<p class="mat-cur-nota">Per questa competenza il curricolo non assegna conoscenze di Metodologie Operative in questo periodo${v.ripiegoEuropea ? `: la UDA si appoggia alla competenza chiave europea «${escapeHtml(v.ripiegoEuropea)}»` : ''}.</p>`;
        const competenza = v.competenza
            ? `<p class="mat-cur-comp"><span class="mat-cur-codice">${escapeHtml(v.competenza)}</span> ${escapeHtml(v.competenzaIntermedia || '')}</p>
               ${abilita ? `<p class="mat-cur-lbl">Abilità</p><ul>${abilita}</ul>` : ''}
               <p class="mat-cur-lbl">Conoscenze</p>${conoscenze}`
            : '<p class="mat-cur-nota">UDA trasversale: non esercita una competenza di indirizzo.</p>';
        return `<div class="mat-cur-uda">
                <p class="mat-cur-titolo"><strong>${escapeHtml(v.anno)} · UDA ${v.n}</strong> ${escapeHtml(v.titolo)}</p>
                ${competenza}
            </div>`;
    }).join('');
    return `<details class="mat-curricolo">
            <summary>Nel programma: ${escapeHtml(sintesi)}</summary>
            ${dettagli}
            <p class="mat-cur-nota">Competenze, abilità e conoscenze sono riportate alla lettera dal curricolo (D.M. 92/2018). <a href="programmi.html">Vai ai programmi</a></p>
        </details>`;
}

// Gerarchia: argomento → materiali (teoria, dispense, attività, prove), poi le verifiche.
// Si mostra solo ciò che ha contenuto: niente categorie o argomenti vuoti.
function renderSezione(materiali, argomenti, opzioni = {}) {
    if (!materiali.length) {
        return `
            <div class="empty-state">
                <p>I materiali di questa sezione vengono pubblicati durante l'anno.</p>
            </div>
        `;
    }

    const verifiche = materiali.filter(m => determinaTipoMateriale(m) === 'verifiche');
    const studio = materiali.filter(m => determinaTipoMateriale(m) !== 'verifiche');

    let gruppi;
    if (argomenti.length) {
        const noti = new Set(argomenti.map(a => a.id));
        gruppi = argomenti.map(a => ({
            id: a.id,
            titolo: a.titolo,
            descrizione: a.descrizione,
            alias: a.alias || [],
            materiali: studio.filter(m => m.argomento === a.id)
        }));
        gruppi.push({
            id: 'altri',
            titolo: 'Altri materiali',
            materiali: studio.filter(m => !noti.has(m.argomento))
        });
    } else {
        // Sezioni senza argomenti (laboratorio, peer tutoring…): si raggruppa per tipo
        gruppi = ORDINE_TIPI.map(tipo => ({
            id: tipo,
            titolo: TIPI[tipo].etichetta.replace(/^\S+\s/, ''),
            materiali: studio.filter(m => determinaTipoMateriale(m) === tipo)
        }));
    }
    gruppi = gruppi.filter(g => g.materiali.length);

    // Se c'è un solo gruppo senza argomenti, il titolo del gruppo è superfluo
    const mostraTitoliGruppo = argomenti.length || gruppi.length > 1;

    let html = '';
    if (gruppi.length) {
        html += `
            <section class="mat-blocco" id="materiali" data-indice="${escapeHtml(opzioni.etichetta || 'Materiali')}">
                ${argomenti.length ? `<h2 class="mat-blocco-titolo">${escapeHtml(opzioni.titolo || '📚 Materiali per argomento')}</h2>` : ''}
                ${gruppi.map(g => renderGruppo(g, mostraTitoliGruppo)).join('')}
            </section>
        `;
    }
    if (verifiche.length) {
        html += `
            <section class="mat-blocco" id="verifiche" data-indice="Verifiche">
                <h2 class="mat-blocco-titolo">📝 Verifiche</h2>
                ${renderVerifiche(verifiche)}
            </section>
        `;
    }
    return html;
}

function renderGruppo(gruppo, mostraTitolo) {
    const ordinati = [...gruppo.materiali].sort((a, b) => {
        const ordine = (a.ordine ?? Number.MAX_SAFE_INTEGER) - (b.ordine ?? Number.MAX_SAFE_INTEGER);
        if (ordine) return ordine;
        const ta = ORDINE_TIPI.indexOf(determinaTipoMateriale(a));
        const tb = ORDINE_TIPI.indexOf(determinaTipoMateriale(b));
        if (ta !== tb) return ta - tb;
        // Dentro lo stesso tipo: prima la versione completa, poi quelle facilitate
        const la = ORDINE_LIVELLI.indexOf(a.livello || '');
        const lb = ORDINE_LIVELLI.indexOf(b.livello || '');
        if (la !== lb) return la - lb;
        return confrontaDate(a, b);
    });
    const intestazione = mostraTitolo ? `
        <div class="mat-gruppo-head">
            <h3>${escapeHtml(gruppo.titolo)}</h3>
            ${gruppo.descrizione ? `<p>${escapeHtml(gruppo.descrizione)}</p>` : ''}
        </div>
    ` : '';
    return `
        <div class="mat-gruppo${mostraTitolo ? ' mat-gruppo--titolato' : ''}" id="arg-${escapeHtml(gruppo.id)}">
            ${(gruppo.alias || []).map(v => `<span id="arg-${escapeHtml(v)}"></span>`).join('')}
            ${intestazione}
            <div class="mat-grid">${ordinati.map(renderCard).join('')}</div>
        </div>
    `;
}

function renderCard(materiale) {
    const tipo = determinaTipoMateriale(materiale);
    const info = TIPI[tipo] || TIPI.download;
    const rawFile = materiale.file || '';
    const filePath = escapeHtml(rawFile);
    const isHtml = /\.html?(\?|#|$)/i.test(rawFile) || /^https?:\/\//.test(rawFile);
    // Le pagine del sito (es. lab_dipendenze.html) si aprono nella stessa scheda
    const linkAttributes = tipo === 'laboratorio' ? ''
        : isHtml ? 'target="_blank" rel="noopener noreferrer"' : 'download';
    const bottone = !isHtml && tipo !== 'download' ? '📥 Scarica' : info.bottone;
    const titolo = escapeHtml(materiale.titolo || 'Materiale');
    const descrizione = materiale.descrizione ? `<p>${escapeHtml(materiale.descrizione)}</p>` : '';

    return `
        <article class="materiale-item mat-${tipo}">
            <span class="mat-tipo">${info.etichetta}</span>
            ${LIVELLI[materiale.livello] ? `<span class="mat-livello mat-livello-${materiale.livello}">${LIVELLI[materiale.livello]}</span>` : ''}
            <h4><a href="${filePath}" ${linkAttributes}>${titolo}</a></h4>
            ${descrizione}
            ${renderCurricolo(rawFile)}
            <a href="${filePath}" class="btn-download" ${linkAttributes}>${bottone}</a>
        </article>
    `;
}

function renderVerifiche(verifiche) {
    const ordinate = [...verifiche].sort(confrontaDate);
    const perQuad = { 1: [], 2: [], altre: [] };
    ordinate.forEach(m => {
        const q = String(m.quadrimestre || '');
        (perQuad[q] || perQuad.altre).push(m);
    });
    const blocchi = [
        { titolo: '1° quadrimestre', voci: perQuad[1] },
        { titolo: '2° quadrimestre', voci: perQuad[2] },
        { titolo: '', voci: perQuad.altre }
    ].filter(b => b.voci.length);
    const conTitoli = blocchi.length > 1 || blocchi[0].titolo;

    return blocchi.map(b => `
        <div class="mat-gruppo">
            ${conTitoli && b.titolo ? `<div class="mat-gruppo-head"><h3>${b.titolo}</h3></div>` : ''}
            <div class="mat-grid">${b.voci.map(renderVerificaCard).join('')}</div>
        </div>
    `).join('');
}

function renderVerificaCard(materiale) {
    const rawFile = materiale.file || '';
    const filePath = escapeHtml(rawFile);
    const titolo = escapeHtml(materiale.titolo || 'Verifica');
    const descrizione = materiale.descrizione ? `<p>${escapeHtml(materiale.descrizione)}</p>` : '';
    const isHtml = /\.html?(\?|#|$)/i.test(rawFile);
    const linkAttributes = isHtml ? 'target="_blank" rel="noopener noreferrer"' : 'download';
    const btnLabel = isHtml ? '🔗 Apri' : '📥 Scarica';

    return `
        <article class="materiale-item mat-verifica">
            <span class="mat-tipo">📝 Verifica</span>
            <h4><a href="${filePath}" ${linkAttributes}>${titolo}</a></h4>
            ${descrizione}
            ${renderCurricolo(rawFile)}
            <a href="${filePath}" class="btn-download" ${linkAttributes}>${btnLabel}</a>
        </article>
    `;
}

// ── Pagine d'anno divise per UDA · 24/12/2026 ──
// biennio.html mostra le card delle UDA; biennio.html?uda=uda-2-2 mostra solo quell'UDA.
const ANNI = {
    biennio: { nome: 'Biennio', del: 'del biennio' },
    terzo: { nome: 'Terzo anno', del: 'del terzo anno' },
    quarto: { nome: 'Quarto anno', del: 'del quarto anno' },
    quinto: { nome: 'Quinto anno', del: 'del quinto anno' },
    // Il laboratorio raccoglie UDA di tutti gli anni: l'indice le divide per classe
    laboratorio: { nome: 'Laboratorio', del: 'del laboratorio' }
};

function etichettaUda(id) {
    const n = /^uda-\d+-(\d+)$/.exec(id || '');
    if (n) return `UDA ${n[1]}`;
    if (id === 'verifiche') return '📝';
    if (id === 'altri') return '📦';
    if (id === 'percorso-quinta') return '🧪';
    return '🔁';
}

function titoloUda(titolo) {
    return String(titolo || '').replace(/^\s*[1-5]ª\s*·\s*/, '');
}

// Laboratorio: laboratorio.html mostra i tasti delle classi, ?classe=3 le UDA della classe, ?uda=… le attività.
const CLASSI_LABORATORIO = {
    1: { nome: 'Prima classe', del: 'della prima' },
    2: { nome: 'Seconda classe', del: 'della seconda' },
    3: { nome: 'Terza classe', del: 'della terza' },
    4: { nome: 'Quarta classe', del: 'della quarta' },
    5: { nome: 'Quinta classe', del: 'della quinta' }
};

// I percorsi senza UDA (percorso-quinta) stanno in quinta
function classeLaboratorio(id) {
    return Number((/^uda-(\d)-/.exec(id) || [])[1]) || 5;
}

function renderClassiLaboratorio(piene) {
    const tasto = n => {
        const quante = piene.filter(u => classeLaboratorio(u.id) === n).length;
        return quante ? `
            <a class="uda-card uda-card--classe" href="?classe=${n}">
                <span class="uda-badge">${n}ª</span>
                <h4>${CLASSI_LABORATORIO[n].nome}</h4>
                <span class="uda-card-piede">
                    <span class="uda-card-conta">${quante} ${quante === 1 ? 'laboratorio' : 'laboratori'}</span>
                    <span class="uda-card-entra">Entra →</span>
                </span>
            </a>` : '';
    };
    return `
        <section class="mat-blocco uda-indice" id="uda" data-indice="Le classi">
            <h2 class="mat-blocco-titolo">🧪 Scegli la classe</h2>
            ${[['Biennio', [1, 2]], ['Triennio', [3, 4, 5]]].map(([titolo, classi]) => `
                <h3 class="uda-indice-gruppo">${titolo}</h3>
                <div class="uda-griglia">${classi.map(tasto).join('')}</div>`).join('')}
        </section>`;
}

// Restituisce true se ha già costruito l'indice "In questa pagina" (vista della singola UDA: nessun indice)
function renderAnnoPerUda(sezione, materiali, argomenti, container, percorso, argomentoPercorso) {
    let anno = ANNI[sezione];
    const verifiche = materiali.filter(m => determinaTipoMateriale(m) === 'verifiche');
    const studio = materiali.filter(m => determinaTipoMateriale(m) !== 'verifiche');
    const noti = new Set(argomenti.map(a => a.id));

    const uda = argomenti.map(a => ({
        id: a.id, titolo: a.titolo, descrizione: a.descrizione, alias: a.alias || [],
        materiali: studio.filter(m => m.argomento === a.id)
    }));
    uda.push({ id: 'altri', titolo: 'Altri materiali', descrizione: 'Materiali che non appartengono a una sola UDA.',
        materiali: studio.filter(m => !noti.has(m.argomento)) });
    uda.push({ id: 'verifiche', titolo: 'Verifiche', descrizione: 'Le verifiche dell’anno, divise per quadrimestre.',
        materiali: verifiche });
    let piene = uda.filter(u => u.materiali.length);

    // I vecchi link alle ancore (quarto.html#arg-uda-4-3, #arg-disabilita, #verifiche…) portano alla sotto-pagina
    const parametri = new URLSearchParams(location.search);
    let scelta = parametri.get('uda');
    if (!scelta && location.hash) {
        const ancora = decodeURIComponent(location.hash.slice(1));
        const trovata = ancora === 'verifiche' ? 'verifiche'
            : ancora === (percorso && percorso.id) ? argomentoPercorso
            : (piene.find(u => `arg-${u.id}` === ancora || u.alias.some(v => `arg-${v}` === ancora)) || {}).id;
        if (trovata) {
            location.replace(`${location.pathname}?uda=${encodeURIComponent(trovata)}`);
            return true;
        }
    }
    const corrente = piene.find(u => u.id === scelta);

    let tornaIndietro = location.pathname;
    if (sezione === 'laboratorio') {
        const classe = corrente ? classeLaboratorio(corrente.id) : Number(parametri.get('classe'));
        if (!CLASSI_LABORATORIO[classe]) {
            container.innerHTML = renderClassiLaboratorio(piene);
            return false;
        }
        anno = CLASSI_LABORATORIO[classe];
        piene = piene.filter(u => classeLaboratorio(u.id) === classe);
        tornaIndietro = `?classe=${classe}`;
        const briciola = document.querySelector('.briciole-percorso [aria-current="page"]');
        if (briciola) {
            const link = document.createElement('a');
            link.href = location.pathname;
            link.textContent = 'Laboratorio';
            briciola.before(link);
            link.insertAdjacentHTML('afterend', '<span class="briciole-sep" aria-hidden="true">›</span>');
            briciola.textContent = anno.nome;
        }
        if (!corrente) {
            document.body.classList.add('vista-uda');
            document.title = `Laboratorio · ${anno.nome} - Metodologie Operative`;
            const testata = document.querySelector('.page-title');
            if (testata) testata.innerHTML = `<p class="uda-sopratitolo">🧪 Laboratorio</p><h2>${anno.nome}</h2>`;
            container.innerHTML = `<p class="uda-indietro"><a href="${location.pathname}">← Tutte le classi</a></p>${renderIndiceUda(sezione, piene)}`;
            const indice = document.getElementById('indice-pagina');
            if (indice) indice.hidden = true;
            return true;
        }
    }

    if (!corrente) {
        if (percorso) percorso.hidden = true;
        container.innerHTML = renderIndiceUda(sezione, piene);
        return false;
    }

    // Vista della singola UDA
    document.body.classList.add('vista-uda');
    const programma = document.getElementById('programma');
    if (programma) programma.hidden = true;
    const testata = document.querySelector('.page-title');
    const titolo = titoloUda(corrente.titolo);
    if (testata) {
        testata.innerHTML = `
            <p class="uda-sopratitolo"><span class="uda-badge">${escapeHtml(etichettaUda(corrente.id))}</span> ${escapeHtml(anno.nome)}</p>
            <h2>${escapeHtml(titolo)}</h2>
            ${corrente.descrizione ? `<p>${escapeHtml(corrente.descrizione)}</p>` : ''}`;
    }
    document.title = `${titolo} · ${anno.nome} - Metodologie Operative`;
    const briciola = document.querySelector('.briciole-percorso [aria-current="page"]');
    if (briciola) {
        const link = document.createElement('a');
        link.href = tornaIndietro;
        link.textContent = anno.nome;
        briciola.replaceWith(link);
        link.insertAdjacentHTML('afterend',
            `<span class="briciole-sep" aria-hidden="true">›</span><span aria-current="page">${escapeHtml(titolo)}</span>`);
    }

    const i = piene.indexOf(corrente);
    const prima = piene[i - 1];
    const dopo = piene[i + 1];
    const navigazione = `
        <nav class="uda-naviga" aria-label="Altre UDA">
            ${prima ? `<a class="uda-naviga-prec" href="?uda=${encodeURIComponent(prima.id)}"><span>← UDA precedente</span>${escapeHtml(titoloUda(prima.titolo))}</a>` : '<span></span>'}
            ${dopo ? `<a class="uda-naviga-succ" href="?uda=${encodeURIComponent(dopo.id)}"><span>UDA successiva →</span>${escapeHtml(titoloUda(dopo.titolo))}</a>` : '<span></span>'}
        </nav>`;
    const indietro = `<p class="uda-indietro"><a href="${tornaIndietro}">← Tutte le UDA ${escapeHtml(anno.del)}</a></p>`;

    if (corrente.id === argomentoPercorso && percorso) {
        // L'UDA con il percorso scritto a mano (quinto anno, area anziani) lo mostra così com'è
        container.innerHTML = '';
        percorso.before(document.createRange().createContextualFragment(indietro));
        percorso.after(document.createRange().createContextualFragment(navigazione));
        percorso.querySelector('.uda9-percorso-testa')?.setAttribute('hidden', '');
    } else {
        if (percorso) percorso.hidden = true;
        const corpo = corrente.id === 'verifiche'
            ? renderVerifiche(corrente.materiali)
            : renderGruppo(corrente, false);
        container.innerHTML = `${indietro}<section class="mat-blocco uda-contenuto">${corpo}</section>${navigazione}`;
    }
    const indice = document.getElementById('indice-pagina');
    if (indice) indice.hidden = true;
    window.scrollTo(0, 0);
    return true;
}

function renderIndiceUda(sezione, piene) {
    const card = u => {
        const conta = {};
        u.materiali.forEach(m => {
            const tipo = determinaTipoMateriale(m);
            conta[tipo] = (conta[tipo] || 0) + 1;
        });
        const voci = u.id === 'verifiche'
            ? [`📝 ${u.materiali.length} ${u.materiali.length === 1 ? 'verifica' : 'verifiche'}`]
            : [`${u.materiali.length} ${u.materiali.length === 1 ? 'attività' : 'attività'}`];
        const totale = u.materiali.length;
        return `
            <a class="uda-card uda-card--${u.id === 'verifiche' ? 'verifiche' : u.id === 'altri' ? 'altri' : 'uda'}" href="?uda=${encodeURIComponent(u.id)}">
                <span class="uda-badge">${escapeHtml(etichettaUda(u.id))}</span>
                <h4>${escapeHtml(titoloUda(u.titolo))}</h4>
                ${u.descrizione ? `<p>${escapeHtml(u.descrizione)}</p>` : ''}
                <span class="uda-card-piede">
                    <span class="uda-card-conta" title="${totale} ${totale === 1 ? 'materiale' : 'materiali'}">${voci.join(' · ')}</span>
                    <span class="uda-card-entra">Entra →</span>
                </span>
            </a>`;
    };
    const uda = piene.filter(u => u.id !== 'verifiche' && u.id !== 'altri');
    const extra = piene.filter(u => u.id === 'verifiche' || u.id === 'altri');
    let blocchi;
    if (sezione === 'biennio') {
        const prima = uda.filter(u => /^\s*1ª/.test(u.titolo));
        const seconda = uda.filter(u => !/^\s*1ª/.test(u.titolo));
        blocchi = [
            { titolo: 'Prima classe', voci: prima },
            { titolo: 'Seconda classe', voci: seconda }
        ].filter(b => b.voci.length);
    } else {
        blocchi = [{ titolo: '', voci: uda }];
    }
    if (extra.length) blocchi.push({ titolo: 'Verifiche e altri materiali', voci: extra });
    return `
        <section class="mat-blocco uda-indice" id="uda" data-indice="Le UDA">
            <h2 class="mat-blocco-titolo">📚 Le unità di apprendimento</h2>
            <p class="uda-indice-guida">Scegli un’UDA: dentro trovi ${sezione === 'laboratorio' ? 'le attività di laboratorio' : 'la teoria, gli esercizi e i laboratori'} di quell’unità.</p>
            ${blocchi.map(b => `
                ${b.titolo ? `<h3 class="uda-indice-gruppo">${escapeHtml(b.titolo)}</h3>` : ''}
                <div class="uda-griglia">${b.voci.map(card).join('')}</div>`).join('')}
        </section>`;
}

// Indice "In questa pagina": raccoglie le sezioni marcate con data-indice
function costruisciIndicePagina() {
    const indice = document.getElementById('indice-pagina');
    if (!indice) return;
    const sezioni = [...document.querySelectorAll('main [data-indice][id]')];
    if (sezioni.length < 2) {
        indice.hidden = true;
        return;
    }
    indice.innerHTML = sezioni
        .map(s => `<a href="#${s.id}">${escapeHtml(s.dataset.indice)}</a>`)
        .join('');
    indice.hidden = false;
}

function confrontaDate(a, b) {
    const da = Date.parse(a.data) || 0;
    const db = Date.parse(b.data) || 0;
    return db - da;
}

// Funzione per escape HTML (sicurezza)
function escapeHtml(text) {
    if (text === undefined || text === null) {
        return '';
    }

    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return String(text).replace(/[&<>"']/g, m => map[m]);
}

function determinaTipoMateriale(materiale) {
    const tipoDichiarato = (materiale.tipo || '').toLowerCase().trim();
    const tipoNormalizzato = typeof tipoDichiarato.normalize === 'function'
        ? tipoDichiarato.normalize('NFD').replace(/[̀-ͯ]/g, '')
        : tipoDichiarato;

    if (tipoNormalizzato.includes('verifica')) {
        return 'verifiche';
    }

    if (tipoNormalizzato === 'laboratorio') {
        return 'laboratorio';
    }

    if (tipoNormalizzato === 'teoria') {
        return 'teoria';
    }

    const paroleChiaveAutentico = ['autentico', 'autentica', 'prove', 'prova', 'compito', 'compiti', 'realta'];

    if (paroleChiaveAutentico.some(keyword => tipoNormalizzato.includes(keyword))) {
        return 'autentico';
    }

    if (tipoNormalizzato === 'interattivo' || tipoNormalizzato === 'interactive') {
        return 'interattivo';
    }

    if (tipoNormalizzato === 'download') {
        return 'download';
    }

    const estensione = (materiale.file || '').trim().toLowerCase();
    if (estensione.endsWith('.html') || estensione.endsWith('.htm')) {
        return 'interattivo';
    }

    return 'download';
}
