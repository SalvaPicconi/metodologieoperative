// «Presentazione LIM»: la stessa pagina di teoria, a tutto schermo, con testi grandi e una schermata alla volta.
// Non sposta e non cancella niente: nasconde e mostra i blocchi già presenti; all'uscita la pagina torna com'era.
// Lo aggiunge scripts/package_aruba.py alle pagine con "tipo": "teoria" di materiali.json.
(() => {
    'use strict';

    const FUORI = 'script,style,template,link,nav,.skip,.skip-link,.barra,.topline,.indice,.strumenti,.identita,' +
        '.mo-obiettivi,.biblio,.piede,footer,.non-stampare,.avviso-confronto:empty,[hidden],.lim-barra,.lim-indice,.lim-avvio,.lim-fonti';
    const DIVISIBILI = 'main,header,section,article,div,ul,ol,dl,table,blockquote,details[open]';
    const INTERI = '.schema,.equazione,.card,.art-card,.hero,svg,[data-lim-intero]';
    const CHIAVE_MISURA = 'mo-lim-misura';
    const MISURE = [0.75, 0.85, 1, 1.15, 1.3, 1.5];

    const html = document.documentElement;
    let attiva = false, schermate = [], corrente = 0, registrati = new Set(), sezioni = [];
    let misura = 1, barra, indice, fonti, avvio, attesa = 0;
    try { misura = MISURE.includes(+localStorage.getItem(CHIAVE_MISURA)) ? +localStorage.getItem(CHIAVE_MISURA) : 1; } catch { /* senza memoria */ }

    const testo = el => el.textContent.replace(/\s+/g, ' ').trim();
    const visibile = el => !el.matches(FUORI) && getComputedStyle(el).display !== 'none';

    // ---------- I blocchi ----------
    const nodo = (el, padre) => ({ el, padre });

    function haTestoSciolto(el) {
        return [...el.childNodes].some(n => n.nodeType === 3 && n.data.trim());
    }

    // Le parti in cui un blocco si può dividere; [] se deve restare intero.
    function parti(n) {
        if (n.parti) return n.parti;
        const el = n.el;
        n.parti = [];
        if (!el.matches(DIVISIBILI) || el.matches(INTERI)) return n.parti;
        let figli;
        if (el.matches('table')) {
            if (el.querySelector('[rowspan]')) return n.parti;
            figli = [...el.tBodies].flatMap(b => [...b.rows]);
        } else {
            if (haTestoSciolto(el)) return n.parti;
            figli = [...el.children].filter(visibile);
            // Titolo della sezione e domanda del riquadro restano visibili in ogni schermata del blocco.
            const fisso = el.matches('details') ? figli.find(f => f.matches('summary'))
                : el.matches('section') ? figli.find(f => f.matches('h2, .section-heading, .titolo-num')) : null;
            if (fisso && figli.length > 1) figli = figli.filter(f => f !== fisso);
        }
        if (el.matches('ol')) {
            let i = el.start - 1;
            figli.forEach(li => { i = li.hasAttribute('value') ? li.value : i + 1; li.style.setProperty('--lim-n', i); });
        }
        // Un blocco con una parte sola si può comunque aprire: dentro può esserci un elenco o una tabella.
        n.parti = figli.map(f => nodo(f, n));
        return n.parti;
    }

    // Un blocco si registra solo quando si divide davvero: altrimenti le sue parti resterebbero nascoste.
    function dividi(n) {
        const p = parti(n);
        p.forEach(x => registrati.add(x.el));
        return p;
    }

    const sezioneDi = n => n.el.closest('section, article, header') || document.body;
    // Una scheda di confronto troppo lunga, una volta divisa, occupa schermate sue: non si mescola con la vicina.
    const schedaDi = n => { for (let x = n; x && x.padre; x = x.padre) if (x !== n && x.padre.el.matches('.confronto')) return x.el; return null; };
    // Un titoletto o una frase che annuncia un elenco non resta da sola in fondo alla schermata.
    const annuncia = n => n.el.matches('h1,h2,h3,h4,dt,.section-heading,.domanda,.etichetta,.etichetta-appr') ||
        (n.el.matches('p') && /:$/.test(testo(n.el)));

    function mostra(nodi) {
        registrati.forEach(el => el.classList.add('lim-via'));
        nodi.forEach(n => { for (let x = n; x; x = x.padre) x.el.classList.remove('lim-via'); });
        scriviFonti(nodi);
    }

    // ---------- Le fonti ----------
    // Chi cita uno studio o una legge mostra la fonte: in fondo alla schermata, solo per le note che vi compaiono.
    const metaDi = a => document.getElementById(decodeURIComponent(a.hash.slice(1)));
    const noteDi = el => [...el.querySelectorAll('.rinvio a[href^="#"]')].filter(a => a.checkVisibility()).map(metaDi).filter(Boolean);
    // Il segno è quello che si legge nel testo: un numero o una lettera.
    function numeroDi(nota) {
        const a = [...document.querySelectorAll('.lim-dentro .rinvio a[href^="#"]')].find(x => metaDi(x) === nota);
        return a ? testo(a).replace(/[[\]]/g, '') : '';
    }

    // La nota intera: dove, su quante persone, con quali limiti. Se è lunga si ferma a fine frase; il resto è nella lente.
    function fonteBreve(nota) {
        const copia = nota.cloneNode(true);
        copia.querySelectorAll('.torna').forEach(t => t.remove());
        const tutto = testo(copia);
        if (!nota.id.startsWith('nota-')) {
            // Voce di bibliografia: autore, anno e titolo, senza la lettera che la precede.
            const voce = tutto.replace(numeroDi(nota) + '. ', '');
            return (voce.match(/^.{3,140}?\d{4}\)\S*.{3,120}?(?<!cap|pp| p)\.(?=\s|$)/) || [voce])[0];
        }
        if (tutto.length <= 170) return tutto;
        const frasi = tutto.slice(0, 170).match(/^.*[^\s.]{3,}[.;](?=\s)/);
        return frasi ? frasi[0].replace(/;$/, '.') : tutto;
    }

    function scriviFonti(nodi) {
        const note = [...new Set(nodi.flatMap(n => noteDi(n.el)))];
        const chiave = note.map(n => n.id).join(' ');
        if (fonti.dataset.note !== chiave) {
            fonti.dataset.note = chiave;
            fonti.replaceChildren();
            if (note.length) {
                const titolo = document.createElement('b');
                titolo.textContent = note.length > 1 ? 'Fonti ' : 'Fonte ';
                fonti.append(titolo);
                note.forEach(n => {
                    const voce = document.createElement('span'), num = document.createElement('sup');
                    num.textContent = numeroDi(n);
                    voce.append(num, ' ' + fonteBreve(n));
                    fonti.append(voce, ' ');
                });
            }
            fonti.hidden = !note.length;
        }
        html.style.setProperty('--lim-piede', (76 + fonti.offsetHeight) + 'px');
    }

    // La nota completa, con la voce della bibliografia, si legge nella lente.
    function apriFonti(note, x, y) {
        const foglio = document.createElement('div');
        foglio.className = 'lim-note';
        note.forEach(n => {
            const p = document.createElement('p');
            const copia = n.cloneNode(true);
            copia.querySelectorAll('.torna').forEach(t => t.remove());
            p.innerHTML = (n.id.startsWith('nota-') ? '<b>' + numeroDi(n) + '.</b> ' : '') + copia.innerHTML;
            foglio.append(p);
            n.querySelectorAll('a[href^="#f-"]').forEach(a => {
                const voce = document.getElementById(decodeURIComponent(a.hash.slice(1)));
                if (!voce) return;
                const q = document.createElement('p');
                q.className = 'lim-voce';
                q.innerHTML = voce.innerHTML;
                foglio.append(q);
            });
        });
        foglio.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
        foglio.querySelectorAll('a').forEach(a => a.replaceWith(...a.childNodes));
        apriLente(fonti, x, y, foglio);
    }

    const altezzaUtile = () => innerHeight - 78 - fonti.offsetHeight;
    function occupato(nodi) {
        const ultimo = nodi[nodi.length - 1];
        let fondo = 0;
        for (let x = ultimo; x; x = x.padre) if (x.el !== document.body) fondo = Math.max(fondo, x.el.getBoundingClientRect().bottom);
        nodi.forEach(n => { fondo = Math.max(fondo, n.el.getBoundingClientRect().bottom); });
        return fondo + html.scrollTop;
    }

    // ---------- Le schermate ----------
    function componi() {
        registrati.forEach(el => el.classList.remove('lim-via'));
        registrati = new Set();
        html.style.setProperty('--lim-cresce', 1);
        html.style.removeProperty('--lim-cala');
        html.scrollTop = 0;
        schermate = [];
        const radici = [...document.body.children].filter(el => visibile(el) && el.classList.contains('lim-dentro'));
        const coda = radici.map(el => nodo(el, null));
        radici.forEach(el => registrati.add(el));
        // I contenitori si aprono sempre; le sezioni sono l'unità che comincia una schermata nuova.
        for (let i = 0; i < coda.length;) {
            const n = coda[i];
            const contenitore = !n.el.matches(INTERI) && (n.el.matches('main,header,section,article,.capitolo') || (n.el.matches('div') && n.el.querySelector('section,article,header')));
            const p = contenitore ? dividi(n) : [];
            if (p.length) coda.splice(i, 1, ...p); else i++;
        }

        let cur = [];
        const chiudi = () => {
            const resto = [];
            while (cur.length > 1 && annuncia(cur[cur.length - 1])) resto.unshift(cur.pop());
            // Solo titoli: restano insieme al blocco che segue.
            if (cur.length === 1 && annuncia(cur[0]) && resto.length) { cur.push(...resto); resto.length = 0; }
            schermate.push(cur);
            cur = [];
            coda.unshift(...resto);
        };
        let guardia = 0;
        while (coda.length && guardia++ < 5000) {
            const n = coda.shift();
            if (cur.length && (sezioneDi(n) !== sezioneDi(cur[0]) || (schedaDi(n) !== schedaDi(cur[cur.length - 1]) && !cur.every(annuncia)))) {
                schermate.push(cur); cur = [];
            }
            const prec = schermate[schermate.length - 1];
            html.classList.toggle('lim-continua', !!prec && sezioneDi(prec[0]) === sezioneDi(n));
            mostra([...cur, n]);
            if (!n.el.getClientRects().length) continue;
            if (occupato([...cur, n]) <= altezzaUtile()) { cur.push(n); continue; }
            const soloTitoli = cur.every(annuncia);
            if (cur.length && !soloTitoli) {
                // Se sotto c'è ancora molto spazio, il blocco comincia qui e continua dopo.
                mostra(cur);
                if (occupato(cur) < altezzaUtile() * .55 && parti(n).length > 1) { coda.unshift(...dividi(n)); continue; }
                coda.unshift(n); chiudi(); continue;
            }
            if (parti(n).length) { coda.unshift(...dividi(n)); continue; }
            // Intero e più alto dello schermo: si scorre.
            cur.push(n); schermate.push(cur); cur = [];
        }
        if (cur.length) schermate.push(cur);

        sezioni = [];
        schermate.forEach((s, i) => {
            const sez = sezioneDi(s[0]);
            const titolo = sez.querySelector('h1, h2, h3');
            if (titolo && !sezioni.some(x => x.sez === sez)) sezioni.push({ sez, titolo, i });
        });
    }

    function vai(i, { fondo = false } = {}) {
        chiudiLente();
        corrente = Math.max(0, Math.min(schermate.length - 1, i));
        mostra(schermate[corrente]);
        html.classList.toggle('lim-continua', corrente > 0 && sezioneDi(schermate[corrente - 1][0]) === sezioneDi(schermate[corrente][0]));
        riempi();
        html.scrollTop = fondo ? html.scrollHeight : 0;
        const sez = [...sezioni].reverse().find(s => s.i <= corrente);
        barra.querySelector('.lim-dove').textContent = sez ? titoloDi(sez.titolo) : '';
        barra.querySelector('.lim-conta').textContent = (corrente + 1) + ' di ' + schermate.length;
        barra.querySelector('.lim-filo').style.width = ((corrente + 1) / schermate.length * 100) + '%';
        barra.querySelector('[data-lim="indietro"]').disabled = corrente === 0;
        barra.querySelector('[data-lim="avanti"]').disabled = corrente === schermate.length - 1;
        segnalaScorrimento();
    }

    // Una schermata con poco testo si ingrandisce tutta insieme (testi, riquadri, tabelle) finché riempie la LIM.
    function riempi() {
        const nodi = schermate[corrente];
        html.style.removeProperty('--lim-cala');
        const prova = x => { html.style.setProperty('--lim-cresce', x); html.scrollTop = 0; return occupato(nodi) <= altezzaUtile() && html.scrollWidth <= innerWidth; };
        if (nodi.some(n => n.el.querySelector('svg,img,video'))) {
            // Un disegno o un video sotto un titolo si abbassa quanto serve per stare intero.
            if (!prova(1)) {
                const troppo = Math.ceil(occupato(nodi) - altezzaUtile());
                if (troppo < innerHeight * .25) html.style.setProperty('--lim-cala', troppo + 'px');
            }
            return;
        }
        let basso = 1, alto = 1.5;
        if (prova(alto)) return;
        for (let i = 0; i < 5; i++) { const m = (basso + alto) / 2; if (prova(m)) basso = m; else alto = m; }
        prova(basso);
    }

    function titoloDi(h) {
        const copia = h.cloneNode(true);
        copia.querySelectorAll('sup').forEach(s => s.remove());
        const num = copia.querySelector('.num');
        const n = num ? num.textContent.trim() + '. ' : '';
        if (num) num.remove();
        return n + testo(copia);
    }

    // Quando una schermata è più alta (schema grande, riquadro aperto) la freccia avanti prima scorre.
    const restaSotto = () => html.scrollHeight - innerHeight - html.scrollTop;
    function segnalaScorrimento() { barra.classList.toggle('lim-altro', restaSotto() > 12); }
    function avanti() {
        if (restaSotto() > 12) html.scrollTop += innerHeight * .6;
        else if (corrente < schermate.length - 1) vai(corrente + 1);
    }
    function indietro() {
        if (html.scrollTop > 12) html.scrollTop -= innerHeight * .6;
        else if (corrente > 0) vai(corrente - 1, { fondo: true });
    }

    // Dopo un cambio di misure si resta sul punto che si stava spiegando.
    function ricomponi(ancora) {
        if (!attiva) return;
        const el = ancora || schermate[corrente]?.[0]?.el;
        html.style.setProperty('--lim-base', Math.max(20, Math.min(innerHeight * .04, innerWidth * .0225) * misura) + 'px');
        componi();
        vai(el ? schermataDi(el) : corrente);
    }
    function rimanda(ancora) {
        clearTimeout(attesa);
        // Con la lente aperta si aspetta: un'immagine che arriva in ritardo non deve chiuderla.
        attesa = setTimeout(() => lente ? rimanda(ancora) : ricomponi(ancora), 120);
    }

    function schermataDi(el) {
        const i = schermate.findIndex(s => s.some(n => n.el.contains(el) || el.contains(n.el)));
        return Math.max(0, i);
    }

    // ---------- La lente: si tocca un pezzo e si ingrandisce al centro ----------
    const RIQUADRI = 'tr,.passi > li,.confronto > *,.card,.mappa li,.definizione,.esempio,.attenzione,.in-breve,.essenziale,.stessa-idea,.verso-esame,.linea-tempo > li';
    const PEZZI = 'li,p,dt,dd,h1,h2,h3,h4,figcaption,blockquote';
    let lente = null;

    function pezzoDa(bersaglio) {
        if (bersaglio.closest('a,button,summary,video,input,textarea,select,label,.lim-barra,.lim-indice')) return null;
        const figura = bersaglio.closest('svg,img');
        if (figura) return figura;
        const riquadro = bersaglio.closest(RIQUADRI);
        const pezzo = bersaglio.closest(PEZZI);
        // Un riquadro che occupa già quasi tutto non si ingrandisce: si prende il pezzo toccato.
        if (riquadro && (!pezzo || riquadro.offsetHeight * riquadro.offsetWidth < innerHeight * innerWidth * .4)) return riquadro;
        return pezzo;
    }

    // Copia con i contenitori vuoti intorno, perché colori, elenchi e tabelle restino uguali.
    function copiaDi(el) {
        let copia = el.cloneNode(true);
        copia.querySelectorAll('.lim-via').forEach(x => x.remove());
        for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) {
            const guscio = x.cloneNode(false);
            if (x.matches('table')) { const testa = x.querySelector('thead'); if (testa && !testa.contains(el)) guscio.append(testa.cloneNode(true)); }
            else if (!x.matches('tbody,thead,tr,ul,ol,dl')) guscio.classList.add('lim-guscio');
            guscio.append(copia);
            copia = guscio;
        }
        copia.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
        copia.removeAttribute('id');
        return copia;
    }

    function apriLente(el, x, y, contenuto) {
        const da = el.getBoundingClientRect();
        lente = document.createElement('div');
        lente.className = 'lim-lente';
        const foglio = document.createElement('div');
        foglio.className = 'lim-foglio';
        lente.append(foglio);
        document.body.append(lente);
        if (el.matches('svg,img')) {
            // Nei disegni e nelle foto si ingrandisce il punto toccato.
            const figura = el.cloneNode(true);
            figura.removeAttribute('id');
            foglio.classList.add('lim-foglio--figura');
            const k = Math.max(1.5, Math.min(2.2, innerWidth * .88 / da.width * 1.3));
            const largo = Math.min(innerWidth * .9, da.width * k), alto = Math.min(innerHeight * .84, da.height * k);
            Object.assign(foglio.style, { width: largo + 'px', height: alto + 'px' });
            const sposta = (punto, misura, vista) => Math.max(Math.min(0, vista - misura * k), Math.min(0, vista / 2 - punto * k));
            figura.style.cssText += `;position:absolute;max-width:none!important;max-height:none!important;width:${da.width * k}px!important;height:${da.height * k}px!important;left:${sposta(x - da.left, da.width, largo)}px;top:${sposta(y - da.top, da.height, alto)}px`;
            foglio.append(figura);
        } else {
            const dentro = document.createElement('div');
            dentro.append(contenuto || copiaDi(el));
            foglio.append(dentro);
            const sta = z => { dentro.style.zoom = z; return dentro.offsetHeight * z <= (innerHeight - 76) * .86 && foglio.scrollWidth <= foglio.clientWidth + 1; };
            let basso = 1, alto = 2.4;
            if (!sta(alto)) { for (let i = 0; i < 6; i++) { const m = (basso + alto) / 2; if (sta(m)) basso = m; else alto = m; } sta(basso); }
        }
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || !foglio.animate) return;
        const a = foglio.getBoundingClientRect();
        const dx = da.left + da.width / 2 - (a.left + a.width / 2), dy = da.top + da.height / 2 - (a.top + a.height / 2);
        foglio.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(.45)`, opacity: .3 },
            { transform: 'translate(0, 0) scale(1.05)', opacity: 1, offset: .7 },
            { transform: 'none', opacity: 1 }
        ], { duration: 420, easing: 'ease-out' });
        scintille(a);
    }

    // Scintille nei colori del logo, lungo il bordo del foglio: durano meno di un secondo.
    function scintille(a) {
        const colori = ['#80cd29', '#ec166c', '#008036', '#57bda8'];
        for (let i = 0; i < 28; i++) {
            const s = document.createElement('i');
            const g = i / 28 * Math.PI * 2, cos = Math.cos(g), sen = Math.sin(g);
            s.style.cssText = `left:${a.left + a.width / 2 + cos * a.width / 2}px;top:${a.top + a.height / 2 + sen * a.height / 2}px;background:${colori[i % 4]}`;
            lente.append(s);
            const lungo = 60 + (i * 37) % 70;
            s.animate([{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 1, offset: .35 }, { transform: `translate(${cos * lungo}px, ${sen * lungo}px) scale(0)`, opacity: 0 }],
                { duration: 650, delay: 240, easing: 'ease-out', fill: 'both' }).onfinish = () => s.remove();
        }
    }

    function chiudiLente() { lente?.remove(); lente = null; }

    function tocco(e) {
        if (lente) { if (!e.target.closest('.lim-barra')) { e.preventDefault(); chiudiLente(); } return; }
        if (e.defaultPrevented || !indice.hidden || String(getSelection()).trim()) return;
        const el = pezzoDa(e.target);
        if (el && el.closest('.lim-dentro')) apriLente(el, e.clientX, e.clientY);
    }

    // ---------- Comandi ----------
    function bottone(azione, etichetta, scritta) {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.lim = azione; b.innerHTML = scritta;
        b.setAttribute('aria-label', etichetta); b.title = etichetta;
        return b;
    }

    function creaBarra() {
        barra = document.createElement('div');
        barra.className = 'lim-barra';
        barra.setAttribute('role', 'toolbar');
        barra.setAttribute('aria-label', 'Comandi della presentazione');
        const filo = document.createElement('span'); filo.className = 'lim-filo';
        const dove = document.createElement('span'); dove.className = 'lim-dove';
        const conta = document.createElement('span'); conta.className = 'lim-conta'; conta.setAttribute('role', 'status');
        barra.append(filo,
            bottone('esci', 'Chiudi la presentazione', '✕ Chiudi'),
            bottone('indice', 'Scegli un argomento', '☰ Argomenti'),
            dove,
            bottone('meno', 'Testo più piccolo', 'A−'),
            bottone('piu', 'Testo più grande', 'A+'),
            bottone('schermo', 'Schermo intero', '⛶'),
            bottone('indietro', 'Schermata precedente', '←'),
            conta,
            bottone('avanti', 'Schermata successiva', '→'));
        indice = document.createElement('div');
        indice.className = 'lim-indice';
        indice.hidden = true;
        fonti = document.createElement('div');
        fonti.className = 'lim-fonti';
        fonti.hidden = true;
        fonti.addEventListener('click', e => {
            e.stopPropagation();
            if (lente) { chiudiLente(); return; }
            apriFonti(fonti.dataset.note.split(' ').map(id => document.getElementById(id)), e.clientX, e.clientY);
        });
        document.body.append(fonti, barra, indice);

        const azioni = {
            esci: chiudiPresentazione, avanti, indietro,
            indice: () => { indice.hidden ? apriIndice() : chiudiIndice(); },
            meno: () => cambiaMisura(-1), piu: () => cambiaMisura(1),
            schermo: () => document.fullscreenElement ? document.exitFullscreen() : schermoIntero()
        };
        barra.addEventListener('click', e => { const b = e.target.closest('button'); if (b) azioni[b.dataset.lim](); });
    }

    function apriIndice() {
        const ol = document.createElement('ol');
        sezioni.forEach(s => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = titoloDi(s.titolo);
            b.addEventListener('click', () => { chiudiIndice(); vai(s.i); });
            const li = document.createElement('li'); li.append(b); ol.append(li);
        });
        indice.replaceChildren(ol);
        indice.hidden = false;
        ol.querySelector('button')?.focus();
    }
    function chiudiIndice() { indice.hidden = true; }

    function cambiaMisura(passo) {
        const i = Math.max(0, Math.min(MISURE.length - 1, MISURE.indexOf(misura) + passo));
        misura = MISURE[i];
        try { localStorage.setItem(CHIAVE_MISURA, misura); } catch { /* senza memoria */ }
        barra.querySelector('[data-lim="meno"]').disabled = i === 0;
        barra.querySelector('[data-lim="piu"]').disabled = i === MISURE.length - 1;
        ricomponi();
    }

    function schermoIntero() {
        // Se il browser non lo permette la presentazione funziona lo stesso nella finestra.
        try { html.requestFullscreen?.()?.catch(() => {}); } catch { /* finestra normale */ }
    }

    function tasti(e) {
        if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select,video')) return;
        if (lente && ['Escape', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); chiudiLente(); return; }
        const suControllo = e.target.closest?.('button,summary,a');
        const mosse = {
            ArrowRight: avanti, ArrowDown: avanti, PageDown: avanti, ArrowLeft: indietro, ArrowUp: indietro, PageUp: indietro,
            Home: () => vai(0), End: () => vai(schermate.length - 1), '+': () => cambiaMisura(1), '-': () => cambiaMisura(-1),
            Escape: () => indice.hidden ? chiudiPresentazione() : chiudiIndice()
        };
        if (!suControllo) mosse[' '] = avanti;
        if (!mosse[e.key]) return;
        e.preventDefault();
        mosse[e.key]();
    }

    // I rimandi interni portano alla schermata giusta; il numero di una nota la apre nella lente.
    function rimandi(e) {
        const a = e.target.closest('a[href^="#"]');
        if (!a || barra.contains(a)) return;
        e.preventDefault();
        const meta = document.getElementById(decodeURIComponent(a.hash.slice(1)));
        if (meta && a.closest('.rinvio')) { if (!lente) { e.stopImmediatePropagation(); apriFonti([meta], e.clientX, e.clientY); } return; }
        if (meta && !meta.closest('.biblio')) vai(schermataDi(meta));
    }

    const suRidimensiona = () => rimanda();
    const suApertura = e => { if (e.target.matches?.('details')) rimanda(e.target); };
    const suImmagine = e => { if (e.target.matches?.('img')) rimanda(); };

    // ---------- Entrata e uscita ----------
    async function apriPresentazione() {
        if (attiva) return;
        attiva = true;
        // Si parte dalla parte che si stava leggendo.
        const lette = [...document.querySelectorAll('main section[id], main section.avvio')].filter(s => s.getBoundingClientRect().top <= innerHeight * .4);
        const partenza = scrollY > innerHeight * .5 ? lette.filter(s => !s.closest('.biblio')).pop() : null;
        if (!barra) creaBarra();
        [...document.body.children].forEach(el => { if (el.matches('main,header,section,article,.shell') && visibile(el)) el.classList.add('lim-dentro'); });
        // Un disegno largo tiene la didascalia sotto, uno alto o quadrato di fianco.
        document.querySelectorAll('figure > svg[viewBox]').forEach(s => { const v = s.viewBox.baseVal; if (v.width > v.height * 1.5) s.parentElement.classList.add('lim-largo'); });
        html.classList.add('lim');
        schermoIntero();
        addEventListener('keydown', tasti);
        addEventListener('resize', suRidimensiona);
        addEventListener('scroll', segnalaScorrimento, { passive: true });
        document.addEventListener('click', rimandi);
        document.addEventListener('click', tocco);
        document.addEventListener('toggle', suApertura, true);
        document.addEventListener('load', suImmagine, true);
        document.querySelectorAll('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
        await document.fonts?.ready;
        if (!attiva) return;
        ricomponi(partenza || document.querySelector('h1'));
        barra.querySelector('[data-lim="avanti"]').focus({ preventScroll: true });
    }

    function chiudiPresentazione() {
        if (!attiva) return;
        attiva = false;
        clearTimeout(attesa);
        const qui = schermate[corrente]?.[0]?.el;
        document.querySelectorAll('.lim-via, .lim-dentro, .lim-largo').forEach(el => {
            el.classList.remove('lim-via', 'lim-dentro', 'lim-largo');
            if (!el.getAttribute('class')) el.removeAttribute('class');
        });
        document.querySelectorAll('ol > li').forEach(li => {
            if (!li.style.getPropertyValue('--lim-n')) return;
            li.style.removeProperty('--lim-n');
            if (!li.getAttribute('style')) li.removeAttribute('style');
        });
        html.classList.remove('lim', 'lim-continua');
        html.style.removeProperty('--lim-base');
        html.style.removeProperty('--lim-cresce');
        html.style.removeProperty('--lim-cala');
        html.style.removeProperty('--lim-piede');
        chiudiIndice();
        removeEventListener('keydown', tasti);
        removeEventListener('resize', suRidimensiona);
        removeEventListener('scroll', segnalaScorrimento);
        document.removeEventListener('click', rimandi);
        document.removeEventListener('click', tocco);
        chiudiLente();
        document.removeEventListener('toggle', suApertura, true);
        document.removeEventListener('load', suImmagine, true);
        if (document.fullscreenElement) document.exitFullscreen();
        if (corrente > 0) qui?.scrollIntoView({ block: 'center', behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' });
        avvio.focus({ preventScroll: true });
    }

    function prepara() {
        avvio = document.createElement('button');
        avvio.type = 'button';
        avvio.className = 'lim-avvio';
        avvio.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 4h18v12H3zM12 16v4M8 20h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>Presentazione LIM';
        avvio.addEventListener('click', apriPresentazione);
        const testata = document.querySelector('.barra, .topline');
        const sito = testata?.querySelector('.sito, .brand');
        if (sito) sito.before(avvio); else if (testata) testata.append(avvio); else document.body.prepend(avvio);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', prepara); else prepara();
})();
