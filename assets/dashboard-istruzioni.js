/*
 * Istruzioni per l'assistente, composte dai dati della dashboard (scripts/cruscotto.py).
 * Una funzione per ogni cosa che manca: percorso, che cosa c'è, che cosa manca, regole, controlli.
 */
(function () {
    const REPO = 'SalvaPicconi/metodologieoperative';
    const RAMO = 'codex/aruba-metodologieoperativessas';
    const SITO = 'https://www.metodologieoperativessas.it/';
    const CLASSE = { primo: 'prima', secondo: 'seconda', terzo: 'terza', quarto: 'quarta', quinto: 'quinta' };
    const CARTELLA = { primo: 'biennio', secondo: 'biennio', terzo: 'terzo', quarto: 'quarto', quinto: 'quinto' };
    const NOMI = {
        teoria: 'pagina di teoria', esercizi: 'pagina di autoapprendimento',
        laboratorio: 'laboratorio', verifica: 'verifica'
    };
    const VUOTE = new Set(['il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'un', 'una', 'uno', 'di', 'del', 'della', 'dell', 'dei', 'delle', 'degli', 'e', 'ed', 'a', 'al', 'alla', 'alle', 'ai', 'in', 'nel', 'nella', 'per', 'con', 'come', 'da', 'dalle', 'dalla', 'si', 'sui', 'su']);

    const anno = u => u.id.split('-')[0];
    const nomeUda = u => `UDA ${u.n} di ${CLASSE[anno(u)]}, «${u.titolo.replace(/«/g, '“').replace(/»/g, '”')}»`;
    const indirizzo = file => SITO + encodeURI(file);
    const elenco = voci => voci.map(v => '- ' + v).join('\n');
    const data = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

    function nomeFile(u, parte) {
        const teoria = u.parti.teoria.pagine.find(f => /_teoria\.html$/.test(f));
        const suffisso = { teoria: '_teoria', esercizi: '_autoapprendimento', laboratorio: '_laboratorio', verifica: '_verifica' }[parte];
        if (teoria && parte !== 'teoria') return teoria.replace(/_teoria\.html$/, suffisso + '.html');
        const parole = u.titolo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
            .split(/[^a-z0-9]+/).filter(p => p && !VUOTE.has(p)).slice(0, 4);
        return `materiali/${CARTELLA[anno(u)]}/${parole.join('_')}${suffisso}.html`;
    }

    function dove(u) {
        return `DOVE
- Repository: ${REPO}, ramo ${RAMO} (non «main»).
- Prima di cominciare leggi CLAUDE.md del ramo e aggiorna la copia: altri possono averlo modificato.
- Leggi anche l’innesco e la mappa del sito nell’ecosistema su Drive (20_DIDATTICA/SITO_METODOLOGIE_OPERATIVE): per questa UDA può esserci già un progetto o una decisione del docente.
- Programma della UDA: programmi-src/moduli-${anno(u)}-anno.json, modulo n. ${u.n}.`;
    }

    function programma(u) {
        const righe = [`Periodo: ${u.periodo || 'da stabilire'}${u.ore ? ' · ' + u.ore : ''}`];
        if (u.sintesi) righe.push('In breve: ' + u.sintesi);
        if (u.competenze.length) righe.push('Competenze: ' + u.competenze.join(', '));
        if (u.prodotto) righe.push('Prodotto finale: ' + u.prodotto);
        const contenuti = u.contenuti.length ? '\nContenuti da coprire:\n' + elenco(u.contenuti) : '';
        return `CHE COSA PREVEDE IL PROGRAMMA\n${elenco(righe)}${contenuti}`;
    }

    function descrivi(m) {
        const note = [];
        if (m.tipo) note.push(m.tipo);
        if (m.note) note.push(m.note + ' note');
        if (m.esercizi) note.push('risposte salvate e corrette');
        if (m.assegnata) note.push('ASSEGNATA COME COMPITO');
        return `${m.titolo}: ${m.file}${note.length ? ' (' + note.join(', ') + ')' : ''}`;
    }

    const esistenti = u => 'CHE COSA C’È GIÀ NELLA UDA\n' + (u.materiali.length ? elenco(u.materiali.map(descrivi)) : '- Niente: la UDA non ha materiali.');

    function vietate(file, compiti) {
        if (!compiti.valido) return '';
        const mie = file.filter(f => compiti.pagine.includes(f));
        return `\n\nPAGINE DA NON TOCCARE\n- Fino al ${data(compiti.scadenza)} non modificare le pagine assegnate come compiti: l’elenco è in assets/compiti-vacanze.json.`
            + (mie.length ? '\n- In questa parte del sito sono: ' + mie.join(', ') + '.' : '');
    }

    const FONTI = [
        'Usa l’indice del libro di testo solo per avere il quadro degli argomenti. Non citare mai il libro di testo o altri manuali scolastici.',
        'Usa solo fonti autorevoli: articoli scientifici, opere originali, leggi, documenti di istituzioni ed enti ufficiali. Cita solo quello che hai letto davvero e dimmi che cosa hai letto soltanto nel riassunto.',
        'Aggancia ogni fonte al testo con una nota numerata. Poche note: solo per dati, esperimenti, teorie e leggi, mai per ciò che sanno tutti. In fondo metti bibliografia e sitografia.',
        'Traduci in modo preciso i titoli e i passi inglesi, conservando il riferimento originale.',
        'Scrivi testi chiari ma ricchi: ogni paragrafo deve insegnare qualcosa che gli studenti non sanno già.',
        'Non usare «normale» senza spiegare che cosa significa e chi lo decide.'
    ];
    const REGOLE = {
        teoria: [
            'La pagina contiene solo la spiegazione: gli esercizi stanno in una pagina a parte.',
            ...FONTI,
            'Usa come modello materiali/biennio/progetto_operativo_teoria.html.'
        ],
        esercizi: [
            'Parti dalla pagina di teoria e collega le due pagine fra loro.',
            'Proponi casi concreti e tappe progressive, con più soluzioni accettabili quando il caso lo permette. Prima le risorse della persona, poi i servizi.',
            'Prevedi almeno un’attività lontano dallo schermo e, sui temi delicati, la possibilità di fermarsi.',
            'Dai un riscontro che spiega, non solo «giusto» o «sbagliato». Per le risposte aperte metti i criteri per rileggersi.',
            'Usa assets/autoapprendimento.js e assets/autoapprendimento.css. Il modello è materiali/biennio/progetto_operativo_autoapprendimento.html.',
            'Aggancia salvataggio e correzione come spiega CLAUDE.md: assets/verifiche-correzione.json, programmi-src/valutazione-pesi.json e, al momento della pubblicazione, private.verifiche_elenco su Supabase.'
        ],
        laboratorio: [
            'Il laboratorio dura al massimo 6-8 ore in tutto.',
            'Indica fasi, tempi, materiali, ruoli, prodotto finale, criteri di osservazione e schede da stampare.',
            'Usa come modello materiali/biennio/fiaba_e_racconto_laboratorio.html.',
            ...FONTI.slice(0, 3)
        ],
        verifica: [
            'La verifica riguarda solo quello che c’è nella teoria e negli esercizi della UDA.',
            'Prevedi domande chiuse, un caso e una risposta aperta, con punteggi, obiettivi minimi e griglia di correzione.',
            'Segui in CLAUDE.md le regole per le verifiche protette da password: soluzioni e password non vanno mai nel codice della pagina.',
            'Non metterla online finché il docente non lo dice.'
        ]
    };
    const REGISTRA = file => `COLLEGARE LA PAGINA AL SITO
- Aggiungi ${file} in materiali.json, nella sezione della classe giusta e fra gli «argomenti» della UDA, e nel modulo della UDA in programmi-src.
- Rigenera con: python3 scripts/programmi.py build`;
    const CHIUDI = `CONTROLLI E CONSEGNA
- python3 scripts/programmi.py check
- python3 scripts/cruscotto.py (la voce deve risultare completa)
- Prova la pagina su computer e telefono.
- Mostrami la bozza in PDF e fammi le domande in banner. Pubblica solo dopo il mio sì.
- Alla fine aggiungi una riga in REGISTRO.md, aggiorna la mappa del sito su Drive e dimmi che cosa non hai potuto verificare.
- Non inserire mai nomi, codici o risposte degli alunni.`;

    function manca(u, parte) {
        const p = u.parti[parte];
        if (p.stato === 'rivedere') return `La teoria c’è (${p.pagine.join(', ')}), ma non ha note numerate e bibliografia: i testi vanno verificati.`;
        if (p.stato === 'condivisa') return `Gli esercizi collegati (${p.pagine.join(', ')}) servono anche ad altre UDA. Manca una pagina dedicata a questa UDA.`;
        if (parte === 'teoria') {
            const miste = u.materiali.filter(m => m.esercizi && m.tipo !== 'verifica' && m.tipo !== 'laboratorio');
            return 'Manca la pagina di teoria.' + (miste.length ? ` Leggi prima ${miste.map(m => m.file).join(', ')}: se contiene già spiegazioni, la teoria nuova deve essere coerente e non ripeterle.` : '');
        }
        if (parte === 'esercizi') return 'Manca la pagina di autoapprendimento.'
            + (u.parti.teoria.stato === 'manca' ? ' Manca anche la teoria: scrivila prima, perché gli esercizi partono da lì.' : '');
        return parte === 'laboratorio' ? 'Non c’è un laboratorio. Valuta se la UDA si presta e, se non si presta, dimmelo.' : 'Non c’è una verifica dedicata.';
    }

    function perParte(u, parte, compiti) {
        const rivedi = u.parti[parte].stato === 'rivedere';
        const file = rivedi ? u.parti[parte].pagine[0] : nomeFile(u, parte);
        return `${rivedi ? 'Rivedi' : 'Prepara'} ${parte === 'laboratorio' ? 'il ' : 'la '}${NOMI[parte]} della ${nomeUda(u)}, del sito Metodologie Operative.

${dove(u)}
- ${rivedi ? 'File da correggere' : 'File da creare (nome proposto)'}: ${file}
- Indirizzo online: ${indirizzo(file)}

CHE COSA MANCA
- ${manca(u, parte)}

${esistenti(u)}

${programma(u)}

REGOLE
${elenco(rivedi ? ['Fai ritocchi minimi: correggi gli errori e aggiungi le fonti senza cambiare il senso e la voce del docente.', ...REGOLE[parte]] : REGOLE[parte])}${vietate(u.materiali.map(m => m.file), compiti)}

${rivedi ? '' : REGISTRA(file) + '\n\n'}${CHIUDI}`;
    }

    function perUda(u, parti, compiti) {
        const righe = parti.map((p, i) => `${i + 1}. ${NOMI[p][0].toUpperCase() + NOMI[p].slice(1)}: ${manca(u, p)} File: ${u.parti[p].stato === 'rivedere' ? u.parti[p].pagine[0] : nomeFile(u, p)}`);
        return `Completa la ${nomeUda(u)}, del sito Metodologie Operative. Lavora una parte alla volta, nell’ordine indicato, e fermati dopo ognuna per farmela approvare.

${dove(u)}

CHE COSA MANCA
${righe.join('\n')}

${esistenti(u)}

${programma(u)}

${parti.map(p => `REGOLE PER ${(p === 'laboratorio' ? 'IL ' : 'LA ') + NOMI[p].toUpperCase()}\n${elenco(REGOLE[p])}`).join('\n\n')}${vietate(u.materiali.map(m => m.file), compiti)}

${REGISTRA('ogni pagina nuova')}

${CHIUDI}`;
    }

    const VERSIONI = { intermedio: 'intermedia', semplificato: 'semplificata' };

    function perVersioni(u, compiti) {
        const nomi = u.versioniMancanti.map(v => VERSIONI[v]);
        const pagina = u.parti.esercizi.pagine[0];
        return `Prepara ${nomi.length > 1 ? 'le versioni' : 'la versione'} ${nomi.join(' e ')} dell’autoapprendimento della ${nomeUda(u)}, del sito Metodologie Operative.

${dove(u)}
- Versione completa da cui partire: ${pagina}
- ${nomi.length > 1 ? 'File da creare (nomi proposti)' : 'File da creare (nome proposto)'}: ${nomi.map(n => pagina.replace(/\.html$/, `_${n}.html`)).join(', ')}

CHE COSA MANCA
- La UDA ha l’autoapprendimento completo, ma non la versione ${nomi.join(' né quella ')}.
- Prima controlla se la pagina completa ha già livelli o aiuti al suo interno: in quel caso dimmelo, perché una pagina in più può non servire.

${esistenti(u)}

REGOLE
${elenco([
        'Segui la skill .claude/skills/nuovo-materiale/SKILL.md, «Esercitazioni (tre livelli)»: gli obiettivi e la sequenza degli esercizi restano uguali alla versione completa, cambia il sostegno.',
        'La pagina completa non si modifica: indirizzo, identificativi e nomi dei campi conservano le risposte già salvate.',
        'Usa come modello le tre versioni di materiali/quinto/invecchiamento_attivo_autoapprendimento.html.',
        'In materiali.json aggiungi "livello": "intermedio" oppure "semplificato", e aggancia le pagine nuove alla correzione (assets/verifiche-correzione.json).'
    ])}${vietate(u.materiali.map(m => m.file), compiti)}

${REGISTRA('ogni pagina nuova')}

${CHIUDI}`;
    }

    function perPunto(p, u, compiti) {
        const bloccata = compiti.valido && p.assegnata;
        return `Risolvi questo punto aperto del sito Metodologie Operative: ${p.titolo}.
${bloccata ? `\nATTENZIONE: la pagina è assegnata come compito fino al ${data(compiti.scadenza)}. Prima di quella data prepara solo la proposta di testo, senza modificare il file.\n` : ''}
DOVE
- Repository: ${REPO}, ramo ${RAMO} (non «main»). Leggi prima CLAUDE.md.
- File: ${p.file}
- Indirizzo online: ${indirizzo(p.file)}${u ? '\n- UDA: ' + nomeUda(u) : ''}

CHE COSA NON VA
- ${p.cosa}

CHE COSA FARE
- ${p.consegna}
- Fai ritocchi minimi e non cambiare identificativi, nomi dei campi e chiavi di salvataggio: contengono le risposte già salvate.
${elenco(FONTI.slice(0, 3))}

${CHIUDI}
- Se il punto resta aperto nella dashboard, aggiorna scripts/cruscotto-note.json.`;
    }

    const perCollegamento = r => `Correggi un collegamento rotto del sito Metodologie Operative.

DOVE
- Repository: ${REPO}, ramo ${RAMO} (non «main»). Leggi prima CLAUDE.md.
- Pagina: ${r.da}
- Collegamento che non funziona: ${r.a}

CHE COSA FARE
- Trova il file giusto e correggi il percorso. Se il file non esiste più, proponi di togliere il collegamento.
- Se la pagina è un vecchio file di lavoro che nessuno apre, dimmelo prima di modificarla.

${CHIUDI}`;

    window.MOIstruzioni = { perParte, perUda, perPunto, perVersioni, perCollegamento, nomeFile, NOMI, CLASSE, VERSIONI, data };
})();
