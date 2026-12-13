import { AreaAlunni } from './alunni-sessione.js?v=20261213tutor';

const aiuti = {
    ada_mappa: {
        consegna: 'Rileggi la scheda e trova il bisogno a cui dare priorità e la preferenza di Ada. Scrivi quale risultato vorresti osservare. Spiega poi chi contribuisce, quale regola della Carta dei servizi entra in gioco e come si può verificare il risultato.',
        esempio: 'In un altro caso, Marco fatica ad aprire una bottiglia e preferisce provare da sé. «Dargli un apribottiglie» indica un aiuto. «Marco apre la bottiglia con l’apribottiglie» descrive un risultato osservabile. Nel dossier, prova a distinguere nello stesso modo il sostegno e l’obiettivo.',
        verifica: 'Rileggi la mappa. Puoi sottolineare un bisogno, una preferenza e un risultato osservabile collegato al bisogno? Controlla poi ruoli, regola e verifica.',
        riscontri: {
            evidenza: 'Riesci a distinguere il bisogno che emerge dai fatti dalla preferenza espressa dalla persona? Cerca un elemento della scheda per ciascuno.',
            obiettivo: 'Rileggi l’obiettivo che hai scritto. Quale azione concreta vedresti fare se l’aiuto funzionasse? Prova a descriverla con un verbo.',
            ruoli: 'Accanto a ogni persona coinvolta, scrivi quale contributo può dare. Quale regola della Carta dei servizi orienta queste scelte?',
            verifica: 'La mappa ha già diversi elementi. Controlla la verifica dell’esito impiegando tre domande: chi osserva, quando e che cosa cerca?'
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

export function aggiungiTutor(campo) {
    const scheda = aiuti[campo.name];
    const tutor = document.createElement('details');
    tutor.className = 'ada-tutor';
    tutor.hidden = true;
    tutor.innerHTML = `
      <summary>Mi serve un aiuto</summary>
      <div class="ada-tutor-azioni">
        <button type="button" data-aiuto="consegna">Spiegami la consegna</button>
        <button type="button" data-aiuto="esempio">Mostrami un esempio diverso</button>
        <button type="button" data-aiuto="riscontro">Aiutami a rivedere il mio tentativo</button>
      </div>
      <p class="ada-tutor-nota">Puoi chiedere fino a cinque riscontri per tutto il dossier. Per ciascun riscontro, OpenAI legge solo il testo di questa risposta. Usa i dati del caso inventato.</p>
      <div class="ada-tutor-risposta" role="status" aria-atomic="true"></div>`;
    campo.after(tutor);

    const risposta = tutor.querySelector('.ada-tutor-risposta');
    const pulsanteRiscontro = tutor.querySelector('[data-aiuto="riscontro"]');
    let versione = 0;
    let modo;
    let ultimoTentativo;
    let ultimoRiscontro;
    function mostra(titolo, testo) {
        const intestazione = document.createElement('strong');
        intestazione.textContent = titolo;
        const paragrafo = document.createElement('p');
        paragrafo.textContent = testo;
        risposta.replaceChildren(intestazione, paragrafo);
    }
    campo.addEventListener('input', () => {
        if (modo !== 'riscontro') return;
        versione++;
        risposta.replaceChildren();
    });
    tutor.addEventListener('click', async evento => {
        const tipo = evento.target.closest('button[data-aiuto]')?.dataset.aiuto;
        if (!tipo || campo.readOnly || tutor.hidden) return;
        modo = tipo;
        const richiesta = ++versione;
        if (tipo === 'consegna' || tipo === 'esempio') {
            mostra(tipo === 'consegna' ? 'Da dove partire' : 'Un esempio per capire il metodo', scheda[tipo]);
            return;
        }
        const tentativo = campo.value.trim();
        if (!tentativo) {
            mostra('Prima fai un tentativo', 'Anche una o due frasi bastano per iniziare. Se sei in dubbio, apri «Spiegami la consegna».');
            return;
        }
        if (tentativo === ultimoTentativo) {
            mostra('Una domanda per rivedere la tua risposta', ultimoRiscontro);
            return;
        }
        pulsanteRiscontro.disabled = true;
        mostra('Leggo il tuo tentativo…', 'Intanto puoi rileggere la consegna.');
        try {
            const esito = await AreaAlunni.riscontroDossierAda(campo.name, tentativo);
            if (richiesta !== versione || campo.readOnly) return;
            const testo = Object.hasOwn(scheda.riscontri, esito?.suggerimento) && scheda.riscontri[esito.suggerimento];
            if (!testo) throw new Error('Riscontro non disponibile');
            ultimoTentativo = tentativo;
            ultimoRiscontro = testo;
            mostra('Una domanda per rivedere la tua risposta', testo);
        } catch (errore) {
            if (richiesta !== versione || campo.readOnly) return;
            const titolo = errore.hint === 'limite' ? 'Hai usato i cinque riscontri. Prova questo controllo guidato.' : 'Controllo guidato';
            mostra(titolo, scheda.verifica);
        } finally {
            pulsanteRiscontro.disabled = false;
        }
    });
    return tutor;
}
