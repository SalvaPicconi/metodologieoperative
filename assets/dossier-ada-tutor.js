import { AreaAlunni } from './alunni-sessione.js?v=20261219dialogo';

const aiuti = {
    ada_mappa: {
        consegna: 'Rileggi la scheda e trova il bisogno a cui dare priorità e la preferenza di Ada. Scrivi quale risultato vorresti osservare. Spiega poi chi contribuisce, quale regola della Carta dei servizi entra in gioco e come si può verificare il risultato.',
        esempio: 'In un altro caso, Marco fatica ad aprire una bottiglia e preferisce provare da sé. «Dargli un apribottiglie» indica un aiuto. «Marco apre la bottiglia con l’apribottiglie» descrive un risultato osservabile. Nel dossier, prova a distinguere nello stesso modo il sostegno e l’obiettivo.',
        verifica: 'Rileggi la mappa. Puoi sottolineare un bisogno, una preferenza e un risultato osservabile collegato al bisogno? Controlla poi ruoli, regola e verifica.',
        riscontri: {
            evidenza: 'Riesci a distinguere il bisogno che emerge dai fatti dalla preferenza espressa dalla persona? Cerca un elemento della scheda per ciascuno.',
            obiettivo: 'Rileggi l’obiettivo che hai scritto. Quale azione concreta vedresti fare se l’aiuto funzionasse? Prova a descriverla con un verbo.',
            ruoli: 'Accanto a ogni persona coinvolta, scrivi quale contributo può dare. Quale regola della Carta dei servizi orienta queste scelte?',
            verifica: 'Quando rileggi la mappa, controlla la verifica dell’esito: chi osserva, quando e che cosa cerca?'
        }
    },
    ada_autonomia: {
        consegna: 'Esamina separatamente vestirsi e andare a colazione. Per ciascuna attività scrivi ciò che accade, quale parte Ada riesce a fare e in quale punto chiede o usa un aiuto. Spiega che cosa le lasci continuare a fare da sé.',
        esempio: 'In un altro caso, Nora versa da sola l’acqua nel bicchiere ma chiede aiuto per aprire il tappo. Aprire il tappo le consente di continuare a versare da sé. Usa la stessa distinzione tra azione autonoma e aiuto mirato nelle due attività del dossier.',
        verifica: 'Per ciascuna delle due attività, riesci a trovare nella tua risposta un fatto, una capacità e un aiuto? Spiega quale capacità il sostegno permette di conservare.',
        riscontri: {
            evidenza: 'Individua nel testo una frase per ciascuna attività. Per quale delle due ti serve ancora un fatto osservabile tratto dalla scheda?',
            distinzione: 'Nelle attività che hai descritto, indica il punto preciso in cui termina ciò che la persona fa da sé e comincia l’aiuto.',
            sostegno: 'Rileggi il sostegno proposto. Quale parte dell’attività può ancora svolgere la persona? Aggiungi questa spiegazione.',
            verifica: 'Confronta i due sostegni. Come ti accorgeresti se in una delle attività stai offrendo più aiuto del necessario?'
        }
    },
    ada_ambiente: {
        consegna: 'Segna in ordine i punti del tragitto. Collega l’ostacolo al momento in cui Ada usa l’ausilio. Proponi al referente un cambiamento concreto e spiega come favorirebbe il passaggio in sicurezza e l’autonomia.',
        esempio: 'In un altro caso, un cavo attraversa il percorso verso il tavolo del laboratorio. Una persona che usa il bastone rallenta proprio lì. Uno studente segnala il punto e propone al referente di spostare il cavo lungo la parete. Individua nel dossier lo stesso legame tra luogo, difficoltà e modifica.',
        verifica: 'Nella tua risposta riesci a seguire il tragitto e localizzare l’ostacolo? Controlla che la modifica riguardi proprio il punto in cui l’ausilio e lo spazio rendono difficile il passaggio.',
        riscontri: {
            tragitto: 'Rileggi il tragitto come se dovessi seguirlo. In quale punto preciso chi legge dovrebbe fermarsi per osservare l’ostacolo?',
            ausilio: 'Metti in relazione lo spazio e l’ausilio. Quale manovra diventa difficile in quel punto e per quale motivo?',
            modifica: 'Controlla la modifica che proponi. Quale problema concreto risolve e che cosa renderebbe più autonomo o sicuro il passaggio?',
            verifica: 'Pensa a una breve prova con il referente. Che cosa osservereste per capire se la modifica facilita davvero il passaggio?'
        }
    },
    ada_procedura: {
        consegna: 'Rileggi il promemoria e metti in ordine i passaggi. Nell’imprevisto, scrivi che cosa diresti ad Ada, che cosa comunicheresti al referente e che cosa puoi fare come studente sotto supervisione.',
        esempio: 'In un altro caso, una persona preferisce rimandare un’attività di gruppo perché il locale è rumoroso. Lo studente ascolta, riferisce la scelta e il motivo al referente e può proporre un orario più tranquillo. Il referente porta la proposta all’équipe. Nel dossier, controlla chi svolge ciascun passaggio.',
        verifica: 'Nella tua risposta riesci a riconoscere tre momenti distinti? Ascolti la persona, descrivi il fatto e lo riferisci al referente. Controlla chi prende la decisione successiva.',
        riscontri: {
            scelta: 'Rileggi la frase che diresti alla persona. Come puoi mostrare di aver ascoltato la sua preferenza prima di avanzare una proposta?',
            segnalazione: 'Prova a individuare la frase da riferire al referente. Si capisce che cosa è successo, che cosa chiede la persona e a chi lo comunichi?',
            ruoli: 'Accanto a ogni azione che hai scritto, indica chi può svolgerla. Dove serve la supervisione e chi concorda la decisione con la persona?',
            procedura: 'Rileggi l’ordine dei passaggi. Quale passaggio cambieresti di fronte all’imprevisto e perché?'
        }
    },
    ada_relazione: {
        consegna: 'Scrivi prima i fatti del caso e poi la tua proposta. Indica che cosa hai rivisto dopo l’imprevisto o il confronto e perché. Concludi indicando chi controllerà il risultato, quando e che cosa osserverà.',
        esempio: 'In un altro caso, dopo il confronto un gruppo sposta un’attività in una stanza più tranquilla. Chi scrive spiega quale osservazione ha motivato il cambio e propone che alla prossima attività il referente verifichi se la persona riesce a partecipare dall’inizio. Nel dossier, collega allo stesso modo riscontro, revisione e verifica.',
        verifica: 'Sottolinea nella relazione un fatto, la proposta finale e il motivo per cui l’hai rivista. Chiudi indicando chi osserva, quando e con quale evidenza.',
        riscontri: {
            fatti: 'Prova a separare in due frasi ciò che risulta dal caso e ciò che tu proponi. Quale osservazione sostiene la tua scelta?',
            revisione: 'Cerca il punto in cui spieghi che cosa hai cambiato. Quale contributo o imprevisto ti ha fatto rivedere la scelta?',
            evidenza: 'Rileggi come pensi di verificare il risultato. Che cosa si deve poter vedere o registrare per dire che la proposta funziona?',
            verifica: 'Controlla l’ultima parte della relazione. Hai detto chi compie la verifica, in quale momento e come raccoglie l’evidenza?'
        }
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

const controlli = {
    ada_mappa: [
        [/\b(bisogn\w*|preferen\w*|fatto)\b/i, 'evidenza'],
        [/\b(obiettiv\w*|risultat\w*)\b/i, 'obiettivo'],
        [/\b(chi|ruol\w*|famigli\w*|regol\w*)\b/i, 'ruoli'],
        [/\b(verific\w*|esito)\b/i, 'verifica']
    ],
    ada_autonomia: [
        [/\b(vestir\w*|colazione|fatt\w*)\b/i, 'evidenza'],
        [/\b(capacit\w*|autonom\w*)\b/i, 'distinzione'],
        [/\b(aiut\w*|sostegn\w*)\b/i, 'sostegno'],
        [/\b(verific\w*|confront\w*)\b/i, 'verifica']
    ],
    ada_ambiente: [
        [/\b(tragitt\w*|ostacol\w*|percorso)\b/i, 'tragitto'],
        [/\b(ausil\w*|deambulator\w*|manovr\w*)\b/i, 'ausilio'],
        [/\b(modific\w*|sicurezz\w*)\b/i, 'modifica'],
        [/\b(verific\w*|prov\w*)\b/i, 'verifica']
    ],
    ada_procedura: [
        [/\b(scelt\w*|preferen\w*|diresti)\b/i, 'scelta'],
        [/\b(segnal\w*|rifer\w*)\b/i, 'segnalazione'],
        [/\b(ruol\w*|supervision\w*|referent\w*)\b/i, 'ruoli'],
        [/\b(passagg\w*|procedur\w*|imprevist\w*)\b/i, 'procedura']
    ],
    ada_relazione: [
        [/\b(fatt\w*|propost\w*)\b/i, 'fatti'],
        [/\b(revision\w*|cambiat\w*|contribut\w*)\b/i, 'revisione'],
        [/\b(evidenz\w*|indicator\w*|risultat\w*)\b/i, 'evidenza'],
        [/\b(verific\w*|quando)\b/i, 'verifica']
    ]
};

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
            const controllo = chiedeRevisione && controlli[campo.name].find(([pattern]) => pattern.test(domanda))?.[1];
            let risposta = guida(domanda, scheda);
            if (chiedeRevisione) {
                risposta = campo.value.trim()
                    ? (scheda.riscontri[controllo] || scheda.verifica)
                    : 'Scrivi una o due frasi nella casella della risposta. Poi chiedimi di rivederle.';
            }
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
