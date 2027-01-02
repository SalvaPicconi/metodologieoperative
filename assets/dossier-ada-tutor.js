import { AreaAlunni } from './alunni-sessione.js?v=20261219dialogo';

const aiuti = {
    ada_mappa: {
        consegna: 'Rileggi la scheda e trova il bisogno a cui dare priorità e la preferenza di Ada. Scrivi quale risultato vorresti osservare. Spiega poi chi contribuisce, quale regola della Carta dei servizi entra in gioco e come si può verificare il risultato.',
        esempio: 'In un altro caso, Marco fatica ad aprire una bottiglia e preferisce provare da sé. «Dargli un apribottiglie» indica un aiuto. «Marco apre la bottiglia con l’apribottiglie» descrive un risultato osservabile. Nel dossier, prova a distinguere nello stesso modo il sostegno e l’obiettivo.',
        verifica: 'Rileggi la mappa. Puoi sottolineare un bisogno, una preferenza e un risultato osservabile collegato al bisogno? Controlla poi ruoli, regola e verifica.'
    },
    ada_autonomia: {
        consegna: 'Esamina separatamente vestirsi e andare a colazione. Per ciascuna attività scrivi ciò che accade, quale parte Ada riesce a fare e in quale punto chiede o usa un aiuto. Spiega che cosa le lasci continuare a fare da sé.',
        esempio: 'In un altro caso, Nora versa da sola l’acqua nel bicchiere ma chiede aiuto per aprire il tappo. Aprire il tappo le consente di continuare a versare da sé. Usa la stessa distinzione tra azione autonoma e aiuto mirato nelle due attività del dossier.',
        verifica: 'Per ciascuna delle due attività, riesci a trovare nella tua risposta un fatto, una capacità e un aiuto? Spiega quale capacità il sostegno permette di conservare.'
    },
    ada_ambiente: {
        consegna: 'Segna in ordine i punti del tragitto. Collega l’ostacolo al momento in cui Ada usa l’ausilio. Proponi al referente un cambiamento concreto e spiega come favorirebbe il passaggio in sicurezza e l’autonomia.',
        esempio: 'In un altro caso, un cavo attraversa il percorso verso il tavolo del laboratorio. Una persona che usa il bastone rallenta proprio lì. Uno studente segnala il punto e propone al referente di spostare il cavo lungo la parete. Individua nel dossier lo stesso legame tra luogo, difficoltà e modifica.',
        verifica: 'Nella tua risposta riesci a seguire il tragitto e localizzare l’ostacolo? Controlla che la modifica riguardi proprio il punto in cui l’ausilio e lo spazio rendono difficile il passaggio.'
    },
    ada_procedura: {
        consegna: 'Rileggi il promemoria e metti in ordine i passaggi. Nell’imprevisto, scrivi che cosa diresti ad Ada, che cosa comunicheresti al referente e che cosa puoi fare come studente sotto supervisione.',
        esempio: 'In un altro caso, una persona preferisce rimandare un’attività di gruppo perché il locale è rumoroso. Lo studente ascolta, riferisce la scelta e il motivo al referente e può proporre un orario più tranquillo. Il referente porta la proposta all’équipe. Nel dossier, controlla chi svolge ciascun passaggio.',
        verifica: 'Nella tua risposta riesci a riconoscere tre momenti distinti? Ascolti la persona, descrivi il fatto e lo riferisci al referente. Controlla chi prende la decisione successiva.'
    },
    ada_relazione: {
        consegna: 'Scrivi prima i fatti del caso e poi la tua proposta. Indica che cosa hai rivisto dopo l’imprevisto o il confronto e perché. Concludi indicando chi controllerà il risultato, quando e che cosa osserverà.',
        esempio: 'In un altro caso, dopo il confronto un gruppo sposta un’attività in una stanza più tranquilla. Chi scrive spiega quale osservazione ha motivato il cambio e propone che alla prossima attività il referente verifichi se la persona riesce a partecipare dall’inizio. Nel dossier, collega allo stesso modo riscontro, revisione e verifica.',
        verifica: 'Sottolinea nella relazione un fatto, la proposta finale e il motivo per cui l’hai rivista. Chiudi indicando chi osserva, quando e con quale evidenza.'
    }
};

const concetti = [
    [/\b(obiettiv\w*|osservabil\w*|indicator\w*)\b/i, 'Un obiettivo descrive il risultato che vuoi ottenere. È osservabile se chi legge può dire quale azione vedrebbe o quale dato registrerebbe. Parti da un bisogno e prova a scrivere il risultato con un verbo concreto.'],
    [/\b(capacit[àa] residu\w*|autonomia|autonom\w*)\b/i, 'Una capacità residua è qualcosa che la persona riesce ancora a fare. Descrivi un’azione precisa e indica in quale punto ha bisogno di aiuto.'],
    [/\b(ausil\w*|ostacol\w*|tragitt\w*)\b/i, 'Un ausilio è uno strumento che facilita un’attività. Per analizzare un passaggio, collega il punto del tragitto, la manovra che la persona deve fare e l’elemento che la ostacola.'],
    [/\b(consegn[ae]|segnala\w*|referente|supervisione)\b/i, 'Nel passaggio di consegne si riferisce un fatto a chi può occuparsene. Chiarisci chi osserva, chi riceve la segnalazione e chi concorda la decisione con la persona.'],
    [/\b(fatt[oi]|propost\w*|revision\w*|imprevist\w*)\b/i, 'Un fatto è qualcosa che risulta dal caso o che hai osservato. Una proposta è un intervento che suggerisci. Nella revisione spiega quale fatto o contributo ti ha fatto cambiare la proposta.'],
    [/\b(bisogn\w*|preferen\w*)\b/i, 'Il bisogno è la difficoltà a cui vuoi dare risposta. La preferenza è ciò che la persona dice di volere. Cerca nella scheda un elemento che ti aiuti a distinguere i due.']
];

/* «Rivedi il mio tentativo»: legge la risposta qui nel browser, senza inviarla a nessuno.
   Cerca gli elementi chiesti dalla consegna, riporta la frase in cui li trova e dà un indizio sul primo che manca.
   Riconosce le parole, non giudica se la risposta è giusta: lo dice anche all'alunno. */
const elementi = {
    ada_mappa: [
        ['il bisogno', /bisogn|difficolt|fatica|ha problemi|non riesce|le serve|ha necessita/, 'Quale difficoltà di Ada metti al primo posto? Cercala nei fatti della scheda di osservazione.'],
        ['la preferenza di Ada', /prefer|vuole|vorrebbe|le piace|desider|sceglie|scelta|da sola/, 'Che cosa dice di volere Ada? La scheda riporta le sue parole per tutte e due le attività.'],
        ['un obiettivo', /obiettiv|risultat|riesca|riusci|in modo che|affinche|\bentro |deve arrivare a/, 'Che cosa vedresti fare ad Ada se l’aiuto funzionasse? Scrivilo con un verbo, non con il nome dell’aiuto.'],
        ['le persone coinvolte', /equipe|figlia|famigli|operator|referent|infermier|fisioterapist/, 'Chi contribuisce, oltre ad Ada? Accanto a ogni persona scrivi che cosa fa.'],
        ['una regola della Carta dei servizi', /carta dei servizi|carta |regol|annot|raccogli\w* la preferenza/, 'Rileggi l’estratto della Carta dei servizi: quale regola riguarda la tua proposta?'],
        ['la verifica', /verific|controll|osserv|dopo (una|due|tre|un) |settiman/, 'Come ti accorgi che l’obiettivo è raggiunto? Indica chi osserva, quando e che cosa guarda.']
    ],
    ada_autonomia: [
        ['il vestirsi', /vest|golfin|botton|maglion/, 'Manca la prima attività. Che cosa succede quando Ada si veste?'],
        ['la colazione', /colazion|deambulat|sala|tragitt|sedia/, 'Manca la seconda attività. Che cosa succede quando Ada va a colazione?'],
        ['che cosa fa da sola', /da sol|da se|riesce|sa fare|autonom|capac|sceglie|cammina|indossa/, 'Quale parte dell’attività Ada svolge senza aiuto? Nella scheda c’è un fatto preciso.'],
        ['l’aiuto che chiede o usa', /aiut|chied|chiama|deambulat|serve/, 'In quale punto Ada si ferma e chiede qualcosa? Scrivi che cosa chiede, o quale ausilio usa.'],
        ['il sostegno che proponi', /propo|sosteg|potre|si puo|lascia|permett|cosi |botton\w* (piu )?grand/, 'Che cosa proponi tu? Scegli un sostegno che lasci ad Ada una parte da fare, e di’ quale.']
    ],
    ada_ambiente: [
        ['il tragitto', /camera|corridoi|sala|percors|tragitt/, 'Scrivi i punti del tragitto in ordine, dalla partenza all’arrivo.'],
        ['l’ostacolo e il suo posto', /sedia|ostacol|ingomb|restring|stretto/, 'Che cosa ferma Ada, e in quale punto preciso? Rileggi la parte «Andare a colazione».'],
        ['l’uso del deambulatore', /deambulat|ausil/, 'Collega l’ostacolo all’ausilio: quale movimento diventa difficile, e perché?'],
        ['la modifica', /spost|togli|liber|modific|propo|allarg|sistem|mett/, 'Che cosa cambieresti in quel punto? Scrivi un’azione precisa da proporre al referente.'],
        ['il motivo della scelta', /perche|cosi |sicur|autonom|in modo|cad|permett/, 'Perché la modifica serve? Spiega l’effetto sulla sicurezza e su ciò che Ada fa da sola.'],
        ['il referente', /referent|segnal|rifer|supervis|tutor/, 'Da studente la modifica si propone, non si decide. A chi la riferisci?']
    ],
    ada_procedura: [
        ['le parole che diresti ad Ada', /[«"“]|\bdirei\b|\bdico\b|le dir|chieder|risponder/, 'Scrivi la frase che diresti ad Ada, come in un dialogo.'],
        ['la sua scelta', /scelt|prefer|aspett|rispett|ascolt|vuole/, 'Che cosa chiede Ada il giorno dell’imprevisto? Mostra che ne tieni conto.'],
        ['il fatto da riferire', /corridoi|gente|affoll|confusion|fatto/, 'Che cosa è successo, e quale motivo dà Ada? Riferisci il fatto senza interpretarlo.'],
        ['a chi lo riferisci', /referent|tutor|supervis/, 'Nel promemoria c’è una persona che riceve la segnalazione: chi è?'],
        ['i passaggi dopo la segnalazione', /equipe|concord|poi|infine|dopo/, 'Chi porta la proposta avanti, e con chi si prende la decisione? Il promemoria lo dice in ordine.'],
        ['che cosa puoi fare tu', /student|tirocin|mio ruolo|posso|propo|sotto supervis/, 'Che cosa puoi fare da studente, e che cosa spetta ad altri? Rileggi «Il tuo ruolo di studente».']
    ],
    ada_relazione: [
        ['i fatti del caso', /golfin|botton|sedia|deambulat|corridoi|colazion|vest/, 'Parti da un fatto della scheda: che cosa fa Ada e dove si ferma?'],
        ['la proposta', /propo|potre|suggeri|intervent|sosteg/, 'Qual è la tua proposta finale? Tienila separata dai fatti.'],
        ['il motivo', /perche|motiv|dato che|poiche|siccome|cosi /, 'Spiega perché la proposta risponde a quel fatto e alla preferenza di Ada.'],
        ['che cosa hai cambiato', /cambi|rivist|rived|modific|aggiorn|invece|prima .* (ora|poi|adesso)/, 'Dopo l’imprevisto o il confronto, che cosa hai cambiato? Scrivi com’era prima e com’è adesso.'],
        ['chi controlla il risultato', /(operator|referent|equipe|figlia|\bada\b|infermier|tutor)[^.]*(verific|controll|osserv|guard|annot)|(verific|controll|osserv|annot)[^.]*(operator|referent|equipe|figlia|infermier|tutor)/, 'Chi controllerà il risultato? Nomina la persona o la figura.'],
        ['quando', /dopo (una|due|tre|un|qualche|alcun)|settiman|giorn[oi]|mese|\bentro\b|domani|ogni /, 'Quando si fa il controllo? Indica un momento preciso.']
    ]
};

// Espressioni da ricontrollare: la domanda rimanda ai documenti del caso, senza dare la soluzione.
const attenzioni = {
    ada_autonomia: [[/(la|le) (vest|infil|abbotton)\w*|al posto (di ada|suo)|faccio (tutto )?io/, 'Hai scritto «{frase}». Quale parte resta da fare ad Ada? Che cosa dice di preferire?']],
    ada_ambiente: [[/carrozzin|sedia a rotelle|bastone/, 'Hai scritto «{frase}». Controlla nella scheda quale ausilio usa Ada.']],
    ada_procedura: [[/(?<!non )(?<!non la )(?<!senza )(decido|obblig\w*|costring\w*|la convinc\w*|insist\w*)/, 'Hai scritto «{frase}». Nel promemoria, chi concorda la decisione? E che cosa puoi fare tu da studente?']]
};

const semplifica = testo => testo.toLowerCase().replace(/’/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// La frase dell'alunno che contiene l'elemento, accorciata attorno alla parola trovata.
function fraseCon(testo, pattern) {
    for (const frase of testo.split(/(?<=[.!?;])\s+|\n+/)) {
        const trovato = pattern.exec(semplifica(frase));
        if (!trovato) continue;
        const parole = frase.trim().split(/\s+/);
        if (parole.length <= 14) return parole.join(' ');
        const inizio = semplifica(frase.trim()).slice(0, trovato.index).split(/\s+/).length - 1;
        const da = Math.max(0, Math.min(inizio - 4, parole.length - 12));
        return (da ? '… ' : '') + parole.slice(da, da + 12).join(' ') + (da + 12 < parole.length ? ' …' : '');
    }
    return '';
}

export function rivedi(nome, risposta) {
    const testo = risposta.normalize('NFC').trim();
    if (!testo) return ['Scrivi una o due frasi nella casella della risposta. Poi chiedimi di rivederle.'];
    const esito = elementi[nome].map(([cosa, pattern, indizio]) => ({ cosa, indizio, frase: fraseCon(testo, pattern) }));
    const presenti = esito.filter(e => e.frase);
    const mancanti = esito.filter(e => !e.frase);
    const righe = [];
    if (presenti.length) righe.push('Nella tua risposta ho trovato:', ...presenti.map(e => `• ${e.cosa}: «${e.frase}»`));
    for (const [pattern, domanda] of attenzioni[nome] || []) {
        const frase = fraseCon(testo, pattern);
        if (frase) righe.push('Da ricontrollare. ' + domanda.replace('{frase}', () => frase));
    }
    if (mancanti.length) {
        righe.push((presenti.length ? 'Non trovo ancora: ' : 'Nella tua risposta non trovo ancora: ') + mancanti.map(e => e.cosa).join(', ') + '.');
        righe.push('Comincia da qui. ' + mancanti[0].indizio);
    } else righe.push('Ho trovato tutte le parti della consegna. Ultimo controllo. ' + aiuti[nome].verifica);
    righe.push('Riconosco le parole, non do un giudizio: se hai detto la stessa cosa in un altro modo, va bene. Rileggi con la rubrica.');
    return righe;
}

const chat = [];
let inAttesa = false;
let esauriti = false;

function aggiornaChat() {
    chat.forEach(({ campo, input, invia, scorciatoie }) => {
        input.disabled = esauriti || campo.readOnly;
        invia.disabled = inAttesa || input.disabled;
        scorciatoie.forEach(pulsante => { pulsante.disabled = input.disabled; });
    });
}

function guida(domanda, scheda) {
    if (/\b(spiegami la consegna|come (inizio|comincio|parto)|da dove (inizio|comincio|parto))\b/i.test(domanda)) return scheda.consegna;
    if (/\b(esempi[oa]|caso diverso)\b/i.test(domanda)) return scheda.esempio;
    if (/\b(svolgilo|risolvi|fammi|scrivimi|soluzione|risposta pronta)\b/i.test(domanda)) {
        return 'Partiamo dalla consegna. ' + scheda.consegna;
    }
    const concetto = concetti.find(([pattern]) => pattern.test(domanda));
    return concetto ? concetto[1] : scheda.consegna;
}

export function aggiungiTutor(campo) {
    const scheda = aiuti[campo.name];
    const tutor = document.createElement('details');
    tutor.className = 'ada-tutor';
    tutor.hidden = true;
    tutor.innerHTML = `
      <summary>Chat con il tutor</summary>
      <div class="ada-tutor-messaggi" role="log" aria-label="Messaggi della chat"></div>
      <div class="ada-tutor-azioni" aria-label="Domande suggerite">
        <button type="button" data-domanda="Spiegami la consegna">Spiegami la consegna</button>
        <button type="button" data-domanda="Mostrami un esempio diverso">Mostrami un esempio</button>
        <button type="button" data-domanda="Aiutami a rivedere il mio tentativo">Rivedi il mio tentativo</button>
      </div>
      <div class="ada-tutor-scrivi">
        <input type="text" aria-label="Scrivi un messaggio al tutor" placeholder="Scrivi un messaggio al tutor" maxlength="240" autocomplete="off">
        <button type="button" data-invia>Invia</button>
      </div>`;
    campo.after(tutor);

    const messaggi = tutor.querySelector('.ada-tutor-messaggi');
    const input = tutor.querySelector('input');
    const invia = tutor.querySelector('[data-invia]');
    const scorciatoie = Array.from(tutor.querySelectorAll('[data-domanda]'));
    chat.push({ campo, input, invia, scorciatoie });
    function aggiungiMessaggio(autore, testo) {
        const messaggio = document.createElement('p');
        messaggio.className = autore === 'Tu' ? 'ada-tutor-messaggio-tuo' : 'ada-tutor-messaggio';
        const nome = document.createElement('strong');
        nome.textContent = autore;
        messaggio.append(nome, document.createTextNode(testo));
        messaggi.append(messaggio);
        messaggi.scrollTop = messaggi.scrollHeight;
    }
    aggiungiMessaggio('Tutor', 'Chiedimi come iniziare, un esempio su un caso diverso o un aiuto per rivedere ciò che hai scritto.');
    scorciatoie.forEach(pulsante => pulsante.addEventListener('click', () => {
        input.value = pulsante.dataset.domanda;
        input.focus();
    }));
    async function inviaMessaggio() {
        const domanda = input.value.trim();
        if (!domanda || inAttesa || esauriti || campo.readOnly || tutor.hidden) return;
        inAttesa = true;
        aggiornaChat();
        try {
            await AreaAlunni.messaggioTutorAda();
            aggiungiMessaggio('Tu', domanda);
            if (input.value.trim() === domanda) input.value = '';
            const chiedeRevisione = /\b(rived\w*|controll\w*|corregg\w*|tentativ\w*|va bene|riscontro)\b/i.test(domanda);
            const risposta = chiedeRevisione ? rivedi(campo.name, campo.value).join('\n') : guida(domanda, scheda);
            aggiungiMessaggio('Tutor', risposta);
        } catch (errore) {
            if (errore.hint === 'limite') {
                esauriti = true;
                chat.forEach(({ input }) => {
                    input.placeholder = 'Hai usato i cinque messaggi';
                });
                aggiungiMessaggio('Tutor', 'Hai usato i cinque messaggi del dossier. Puoi continuare con la consegna e la rubrica.');
            } else {
                aggiungiMessaggio('Tutor', 'La chat è momentaneamente indisponibile. Puoi proseguire con la consegna e riprovare.');
            }
        } finally {
            inAttesa = false;
            aggiornaChat();
        }
    }
    invia.addEventListener('click', inviaMessaggio);
    input.addEventListener('keydown', evento => {
        if (evento.key === 'Enter' && !evento.isComposing) {
            evento.preventDefault();
            inviaMessaggio();
        }
    });
    return tutor;
}
