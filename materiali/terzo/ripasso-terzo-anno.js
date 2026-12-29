(() => {
    'use strict';

    const STORAGE_KEY = 'mo:ripasso-terzo-anno:v3';
    const vistaCorrezione = new URLSearchParams(location.search).has('correzione');

    const missions = [
        {
            id: 0,
            section: 'Persona e intervento',
            title: 'Persona, bisogni e relazione d’aiuto',
            subtitle: 'Il modello bio-psico-sociale e il ruolo professionale nella relazione con la persona.',
            minutes: 30,
            chips: ['modello bio-psico-sociale', 'relazione d’aiuto', 'servizi'],
            intro: '<p>Nei servizi non si incontra “un problema”, ma una <strong>persona inserita in un contesto</strong>. Per comprendere una situazione occorre considerare insieme condizioni di salute, vissuti, relazioni, ambiente e risorse disponibili.</p>',
            theory: [
                ['Il bisogno non è un’etichetta', '<p>Un bisogno segnala una distanza tra la situazione presente e una condizione di benessere possibile. Può essere <strong>espresso direttamente</strong>, osservato da altri oppure non ancora riconosciuto. Non definisce tutta la persona e deve essere letto insieme a capacità, desideri e risorse.</p>'],
                ['Le tre dimensioni', '<p>La dimensione <strong>biologica</strong> riguarda corpo, salute e autonomia; quella <strong>psicologica</strong> emozioni, pensieri e motivazione; quella <strong>sociale</strong> relazioni, casa, scuola, lavoro, reddito e territorio. Le dimensioni <span class="hl">si influenzano continuamente</span>.</p>'],
                ['La relazione d’aiuto', '<p>Aiutare professionalmente significa ascoltare, comprendere la domanda, concordare obiettivi realistici e sostenere l’autonomia. <strong>Non significa decidere al posto della persona</strong>. L’operatore distingue ciò che osserva dalle proprie interpretazioni e rispetta ruolo, riservatezza e limiti professionali.</p>'],
                ['Dal bisogno ai servizi', '<p>Un bisogno non conduce automaticamente a una prestazione. Prima di orientare occorre verificare domanda della persona, urgenza, requisiti di accesso, risorse già presenti, ostacoli concreti e disponibilità effettiva del servizio.</p><p class="example-line"><strong>Esempio:</strong> per una persona anziana che non esce più di casa non basta indicare un centro diurno; bisogna capire perché non esce, se lo desidera, come potrebbe raggiungerlo e quali sostegni sono già presenti.</p>']
            ],
            questions: [
                { q: 'Una persona anziana ha dolore al ginocchio, ha paura di cadere e ha smesso di vedere gli amici. Quale lettura applica correttamente il modello bio-psico-sociale?', options: ['Il dolore al ginocchio spiega tutto il resto: curato quello, il bisogno è risolto', 'Dolore, paura e isolamento si influenzano a vicenda e si considerano insieme', 'Il problema è soprattutto sociale, perché la conseguenza più grave è aver perso gli amici', 'Finché manca una diagnosi medica non si possono fare domande alla persona'], answer: 1, hint: 'Nel caso ci sono il corpo, un’emozione e delle relazioni. La tua risposta li tiene tutti e tre?', why: 'Il caso contiene aspetti biologici, psicologici e sociali che possono rafforzarsi a vicenda.' },
                { q: 'Quale frase descrive un bisogno senza trasformarlo in un’etichetta?', options: ['Da due settimane si comporta da persona non collaborante con gli operatori', 'Rifiuta sempre qualsiasi aiuto, anche quando le viene spiegato con calma', 'In due settimane ha rifiutato tre proposte: teme di perdere autonomia', 'Non capisce che cosa è meglio per lei e per questo dice di no a tutto'], answer: 2, hint: 'Cerca la frase in cui non c’è nessun «sempre» e nessun giudizio su com’è la persona.', why: 'La frase distingue fatti osservabili e parole della persona da giudizi generali.' },
                { q: 'Durante un colloquio la persona chiede all’operatore di scegliere al suo posto. Qual è la risposta professionale più corretta?', options: ['Scegliere al suo posto la soluzione più sicura, così si riduce la sua ansia', 'Spiegare possibilità e conseguenze e sostenerla mentre sceglie', 'Non dare informazioni, perché potrebbero influenzare la sua decisione', 'Chiedere ai familiari di decidere, visto che la conoscono meglio di tutti'], answer: 1, hint: 'Chi decide, alla fine? E ha gli elementi per farlo?', why: 'L’operatore informa e sostiene, ma mantiene la persona protagonista delle decisioni.' },
                { q: 'Quando un bisogno può essere definito “espresso”?', options: ['Quando una norma lo riconosce come un diritto', 'Quando la persona lo comunica o fa una richiesta', 'Quando l’operatore lo osserva e lo ritiene urgente', 'Quando sul territorio esiste un servizio che risponde'], answer: 1, hint: '«Espresso» vuol dire detto. Detto da chi?', why: 'Il bisogno espresso emerge dalla comunicazione o dalla domanda della persona.' },
                { q: 'Prima di indirizzare una persona a un servizio, quale controllo è indispensabile?', options: ['Che sia il servizio più vicino a casa e il più comodo da raggiungere', 'Che sia adatto, che lei abbia i requisiti e che ci sia posto', 'Che sia un servizio conosciuto e consigliato da altre famiglie', 'Che la persona sia già stata rassicurata sul fatto che sarà accolta'], answer: 1, hint: 'Immagina che la persona arrivi allo sportello e le dicano di no. Che cosa andava controllato prima?', why: 'L’orientamento deve basarsi su informazioni operative verificate, senza promettere l’accesso.' },
                { q: 'Quale comportamento sostiene l’autonomia?', options: ['Svolgere il compito al posto della persona quando è stanca o lenta', 'Dare l’aiuto che serve e ridurlo quando le capacità aumentano', 'Mantenere sempre lo stesso livello di aiuto, per darle sicurezza', 'Guardare solo il risultato finale, senza badare a come ci è arrivata'], answer: 1, hint: 'Pensa a che cosa succede all’aiuto quando la persona impara a fare da sola.', why: 'Il sostegno è proporzionato e viene ridotto quando la persona può agire con maggiore autonomia.' }
            ],
            openQuestions: ['Definisci con parole tue il modello bio-psico-sociale.', 'Costruisci un esempio in cui un cambiamento in una dimensione produca conseguenze nelle altre due.', 'Spiega la differenza tra sostenere una persona e sostituirsi a lei.'],
            openModels: ['La persona si legge su tre dimensioni: biologica (corpo e salute), psicologica (emozioni e pensieri), sociale (relazioni, casa, lavoro, reddito). La parola che non deve mancare è «insieme»: si influenzano a vicenda.', 'Esempio. Un uomo perde il lavoro (sociale). Si sente inutile e non dorme (psicologica). Mangia male e la pressione sale (biologica). Nel tuo esempio si vede il passaggio dall’una all’altra?', 'Sostenere: preparo gli ingredienti e lei cucina. Sostituirsi: cucino io perché faccio prima. Nel secondo caso il pranzo è pronto, ma la persona ha perso un’occasione di fare da sola.'],
            teacher: 'Confronta le definizioni e verifica che compaiano sia le tre dimensioni sia la loro reciproca influenza.'
        },
        {
            id: 1,
            section: 'Progettazione',
            title: 'Il progetto individualizzato',
            subtitle: 'Dall’analisi della situazione alla verifica degli interventi.',
            minutes: 30,
            chips: ['analisi', 'obiettivi', 'verifica'],
            intro: '<p>Il progetto individualizzato collega ciò che sappiamo della situazione con un cambiamento possibile. Non è un elenco di attività e non procede in modo rigido: <strong>osservazione, interpretazione e verifica si richiamano continuamente</strong>.</p>',
            theory: [
                ['Analizzare la situazione', '<p>Si raccolgono fatti, parole della persona, informazioni sul contesto, risorse, difficoltà e vincoli. Raccolta e lettura non sono compartimenti separati: <span class="hl">una prima interpretazione fa nascere nuove domande</span>, e le nuove informazioni possono modificare l’interpretazione iniziale.</p>'],
                ['Formulare l’obiettivo', '<p>Un obiettivo indica il <strong>cambiamento atteso</strong>, non l’attività da svolgere. Deve essere realistico, comprensibile, coerente con la volontà della persona e verificabile.</p><p class="example-line"><strong>Esempio:</strong> “entro otto settimane partecipare a due attività di gruppo alla settimana” è un obiettivo; “iscrizione al centro” è un’azione.</p>'],
                ['Definire gli interventi', '<p>Per ogni azione vanno chiariti responsabilità, tempi, risorse, modalità operative e raccordi con la rete. Due persone con lo stesso bisogno possono richiedere interventi diversi perché cambiano contesto, capacità e preferenze.</p>'],
                ['Verificare e valutare', '<p>La <strong>verifica in itinere</strong> controlla durante il percorso se le azioni producono segnali utili. La <strong>valutazione</strong> considera risultati, processo, ostacoli e modifiche necessarie. Se i dati non confermano l’ipotesi iniziale, il progetto si corregge.</p>']
            ],
            questions: [
                { q: 'Durante l’analisi emergono nuove informazioni che contraddicono l’ipotesi iniziale. Che cosa deve fare l’équipe?', options: ['Tenere l’ipotesi iniziale, per non rallentare un progetto già avviato', 'Annotarle e riprenderle soltanto nella valutazione finale', 'Rivedere l’interpretazione e, se serve, obiettivi e interventi', 'Cambiare subito il servizio, perché quello scelto non era adatto'], answer: 2, hint: 'L’ipotesi è una spiegazione provvisoria. Che cosa si fa quando i fatti non la confermano?', why: 'La progettazione è circolare: nuove informazioni possono richiedere una revisione.' },
                { q: 'Quale formulazione descrive un obiettivo e non un’attività?', options: ['Iscrivere Marco al laboratorio di cucina del centro entro la fine del mese', 'Telefonare al centro diurno per sapere giorni, orari e posti liberi', 'Entro sei settimane Marco frequenta con continuità un’attività scelta da lui', 'Compilare con la famiglia la scheda di accesso e consegnarla al Comune'], answer: 2, hint: 'Tre frasi dicono che cosa fanno gli operatori. Una dice che cosa cambia per Marco.', why: 'L’obiettivo indica il cambiamento atteso; le altre formulazioni descrivono azioni.' },
                { q: 'Quale elemento rende verificabile un obiettivo?', options: ['Una formulazione ampia, che vada bene in ogni situazione', 'Un segnale che si può osservare e un tempo entro cui guardarlo', 'Il nome del servizio che si occupa della persona', 'Il numero dei professionisti coinvolti e delle ore previste'], answer: 1, hint: 'Devi poter dire «raggiunto» o «non raggiunto». Che cosa ti serve per dirlo, e quando?', why: 'Indicatore e tempo permettono di confrontare il risultato con ciò che era atteso.' },
                { q: 'Un intervento non viene svolto perché manca il trasporto. Come va considerata questa informazione?', options: ['Come una mancanza di impegno da parte della persona', 'Come un ostacolo concreto da affrontare nella revisione', 'Come la prova che l’obiettivo scelto era sbagliato', 'Come un problema pratico che non riguarda il progetto'], answer: 1, hint: 'Senza trasporto l’obiettivo cambia, o cambia il modo di raggiungerlo?', why: 'Gli ostacoli di contesto incidono sull’attuazione e devono entrare nella verifica.' },
                { q: 'Qual è la differenza principale tra verifica in itinere e valutazione?', options: ['La verifica riguarda i documenti del progetto, la valutazione riguarda la persona', 'La verifica si fa durante il percorso, la valutazione legge risultati e processo', 'Nessuna: sono due nomi diversi per lo stesso controllo, che si fa alla fine', 'La valutazione si fa prima dell’intervento, la verifica quando è concluso'], answer: 1, hint: '«In itinere» vuol dire lungo la strada. Allora quando si fa la verifica?', why: 'La verifica consente correzioni durante il percorso; la valutazione legge ciò che è avvenuto.' },
                { q: 'Due persone hanno difficoltà simili ma desideri e reti diverse. Il progetto dovrebbe:', options: ['Prevedere le stesse attività, per trattare tutti allo stesso modo', 'Cambiare in base a obiettivi, risorse e contesto di ciascuno', 'Dipendere dal servizio che in quel momento ha posti liberi', 'Essere deciso dal professionista con più anni di esperienza'], answer: 1, hint: 'Le difficoltà sono simili. Che cosa, invece, è diverso?', why: 'Individualizzare significa costruire un percorso coerente con quella persona e quella situazione.' }
            ],
            openQuestions: ['Spiega la differenza tra obiettivo e intervento e scrivi un esempio di entrambi.', 'Formula un obiettivo verificabile per una persona che vuole riprendere a uscire dopo un periodo di isolamento.', 'Descrivi un caso in cui la verifica in itinere potrebbe portare a modificare il progetto.'],
            openModels: ['Obiettivo: il cambiamento atteso, per esempio «entro due mesi Anna esce di casa due volte a settimana». Intervento: ciò che si fa per arrivarci, per esempio «un volontario la accompagna al mercato». Se togli l’intervento, l’obiettivo si capisce ancora?', 'Esempio: «Entro sei settimane esce una volta a settimana per un’attività scelta da lei». Controlla il tuo: c’è un tempo? C’è qualcosa che si può contare o vedere? L’ha scelto la persona?', 'Esempio: dopo tre settimane Paolo ha saltato due incontri su tre, perché l’autobus arriva tardi. L’obiettivo resta, cambia l’orario. Nel tuo caso si capisce quale dato ha fatto cambiare il progetto?'],
            teacher: 'Nel confronto, separa sempre il cambiamento atteso dalle azioni scelte per raggiungerlo.'
        },
        {
            id: 2,
            section: 'Lavoro professionale',
            title: 'Reti, équipe e documentazione',
            subtitle: 'Risorse formali e informali, ruoli professionali e scrittura dei fatti osservati.',
            minutes: 35,
            chips: ['lavoro di rete', 'équipe', 'documentazione'],
            intro: '<p>Le situazioni complesse richiedono più risorse coordinate. Lavorare in rete significa <strong>collegare persone, servizi e responsabilità</strong>; lavorare in équipe significa integrare punti di vista professionali diversi senza confondere i ruoli.</p>',
            theory: [
                ['Rete informale e rete formale', '<p>La <strong>rete informale</strong> nasce dai legami: familiari, amici, vicini e persone significative. La <strong>rete formale</strong> comprende servizi e professionisti con mandato e responsabilità definite. Le due reti possono collaborare, ma una non sostituisce automaticamente l’altra.</p>'],
                ['Che cosa significa coordinare', '<p>Per ogni componente della rete occorre chiarire contributo possibile, limiti, modalità di comunicazione e responsabilità. Una buona mappa mostra anche i collegamenti assenti o fragili.</p>'],
                ['Il lavoro d’équipe', '<p>Ogni professionista porta dati e valutazioni pertinenti al proprio ruolo. L’équipe confronta ipotesi, definisce priorità, distribuisce compiti e stabilisce tempi di verifica. Il dissenso motivato è utile quando resta centrato sui dati e sugli obiettivi.</p>'],
                ['Documentare senza giudicare', '<p>Un resoconto professionale descrive <span class="hl">comportamenti osservabili, contesto, data e interventi effettuati</span>. “Durante l’attività ha lasciato il tavolo dopo dieci minuti” è un dato; “è svogliato” è un giudizio.</p>']
            ],
            questions: [
                { q: 'Una vicina porta la spesa e avvisa il figlio quando nota difficoltà. In quale rete si colloca?', options: ['Nella rete formale, perché l’aiuto è regolare e tutti ci contano', 'Nella rete informale, perché agisce per un legame di vicinato', 'Nell’équipe professionale, perché informa il figlio dei problemi', 'Nel servizio domiciliare, perché aiuta la persona a casa sua'], answer: 1, hint: 'Chiediti perché lo fa: per un incarico di lavoro o per un legame?', why: 'La regolarità dell’aiuto non trasforma un legame personale in un mandato professionale.' },
                { q: 'Quale elemento deve comparire in una mappa di rete utile?', options: ['L’elenco completo dei nomi e dei numeri di telefono', 'Che cosa può fare ciascuno, i suoi limiti e i collegamenti', 'I servizi pubblici, lasciando fuori parenti, amici e vicini', 'Un giudizio su quanto ogni componente si è impegnato finora'], answer: 1, hint: 'La mappa serve a decidere chi fa che cosa. Un elenco di nomi basta?', why: 'La mappa serve a capire chi può fare che cosa e come le risorse comunicano.' },
                { q: 'Quale informazione è pertinente in una riunione d’équipe?', options: ['Un dettaglio della vita privata, anche se non riguarda il progetto', 'Un comportamento osservato che incide sull’obiettivo concordato', 'Un’opinione personale sulla famiglia, detta con sincerità', 'Tutto ciò che l’operatore sa, così nessuno resta all’oscuro'], answer: 1, hint: 'Prima di dirla in riunione chiediti: serve al progetto? È un fatto?', why: 'Si condividono le informazioni necessarie al progetto, nel rispetto della riservatezza.' },
                { q: 'Due professionisti interpretano diversamente un comportamento. Qual è il passaggio corretto?', options: ['Seguire l’interpretazione di chi lavora nel servizio da più anni', 'Confrontare fatti e ipotesi, poi decidere insieme', 'Non scrivere il disaccordo nel verbale, per proteggere l’équipe', 'Sospendere ogni intervento finché non la pensano allo stesso modo'], answer: 1, hint: 'Da dove si riparte quando due spiegazioni non coincidono?', why: 'Il confronto deve partire dai dati e rendere esplicite le diverse ipotesi.' },
                { q: 'Quale frase è adatta a un resoconto professionale?', options: ['Durante la mattinata la ragazza è stata aggressiva con il docente', 'La ragazza non rispetta mai nessuno, nemmeno quando viene richiamata', 'Alle 10:15, dopo il richiamo, ha alzato la voce ed è uscita dall’aula', 'La ragazza ha un brutto carattere e oggi lo ha dimostrato di nuovo'], answer: 2, hint: 'Cerca la frase che una videocamera avrebbe potuto registrare.', why: 'La frase indica tempo e comportamenti osservabili senza attribuire un tratto stabile.' },
                { q: 'Se la famiglia non riesce più a garantire da sola l’assistenza, il lavoro di rete dovrebbe:', options: ['Chiederle di organizzarsi meglio e di distribuire i compiti tra i parenti', 'Unire aiuti formali e informali, chiarendo compiti e limiti', 'Lasciarla fuori dal progetto, così può finalmente riposare', 'Attivare il primo servizio che ha posto, senza perdere altro tempo'], answer: 1, hint: 'La famiglia non deve fare tutto, ma nemmeno sparire.', why: 'La rete integra le risorse senza scaricare il compito su una sola parte.' }
            ],
            openQuestions: ['Definisci rete formale e rete informale e fornisci un esempio per ciascuna.', 'Trasforma la frase “non collabora ed è pigro” in una descrizione professionale basata su fatti osservabili.', 'Spiega che cosa dovrebbe decidere un’équipe al termine di una riunione su un caso.'],
            openModels: ['Formale: servizi e professionisti con un incarico, per esempio l’assistente sociale del Comune. Informale: persone legate da affetto o vicinanza, per esempio una vicina. La differenza sta nell’incarico, non in quanto aiutano.', 'Esempio: «Negli ultimi tre incontri è arrivato con venti minuti di ritardo e non ha iniziato la scheda. Ha detto di non capire la consegna». Nella tua frase è rimasto un aggettivo sul carattere? Toglilo.', 'Quattro cose: la priorità, chi fa che cosa, entro quando, e il giorno in cui ci si rivede per controllare. Se nella tua risposta manca un nome accanto a un compito, quel compito non lo farà nessuno.'],
            teacher: 'Proietta alcune risposte e chiedi alla classe di individuare dati, interpretazioni e giudizi.'
        },
        {
            id: 3,
            section: 'Laboratorio',
            title: 'Autobiografia, memoria e narrazione',
            subtitle: 'Usare il racconto di sé rispettando libertà, riservatezza e significati personali.',
            minutes: 25,
            chips: ['autobiografia', 'memoria', 'ascolto'],
            intro: '<p>Il lavoro autobiografico collega eventi, persone significative, passaggi di crescita e risorse. Non cerca una cronologia perfetta: aiuta a riconoscere il significato che la persona attribuisce alla propria esperienza.</p>',
            theory: [
                ['Memoria e selezione', '<p>Ricordare non significa riprodurre il passato in modo identico. La memoria seleziona e riorganizza gli eventi a partire dal presente. Per questo due persone possono attribuire significati diversi allo stesso episodio.</p>'],
                ['Libertà e protezione', '<p>Nessuno deve essere obbligato a raccontare esperienze intime. L’attività deve offrire possibilità di scelta, regole di ascolto, assenza di giudizio e alternative su episodi scolastici o inventati.</p>'],
                ['Dalla storia alle risorse', '<p>Una mappa autobiografica può far emergere capacità sviluppate, persone di sostegno, momenti di cambiamento e strategie utilizzate. Questi elementi possono diventare risorse per un progetto futuro.</p>'],
                ['Trasfigurare l’esperienza', '<p>Scrittura, immagini, oggetti o personaggi simbolici permettono di raccontare un’esperienza senza esporla in modo diretto. La trasformazione creativa costruisce una distanza che può renderla comunicabile.</p>']
            ],
            questions: [
                { q: 'Qual è l’obiettivo principale di una mappa autobiografica?', options: ['Ricostruire tutte le date della propria vita senza fare errori', 'Trovare collegamenti, significati, risorse e cambiamenti', 'Controllare se i ricordi corrispondono a ciò che è successo davvero', 'Confrontare la propria storia con quella dei compagni di classe'], answer: 1, hint: 'La cronologia perfetta non interessa. Che cosa si cerca, allora?', why: 'Il valore formativo sta nei significati e nei collegamenti.' },
                { q: 'Uno studente non vuole condividere un episodio personale. Quale scelta è corretta?', options: ['Insistere con gentilezza, perché l’attività chiede sincerità', 'Proporre un’alternativa e rispettare la sua scelta', 'Chiedere ai compagni più vicini di convincerlo a parlare', 'Esonerarlo dall’attività e fargli fare altro da solo'], answer: 1, hint: 'Deve poter lavorare con gli altri senza raccontare ciò che non vuole.', why: 'La condivisione autobiografica deve essere volontaria e protetta.' },
                { q: 'Due persone ricordano diversamente lo stesso evento. Che cosa indica?', options: ['Che una delle due non dice la verità e va aiutata ad ammetterlo', 'Che la memoria seleziona e dà significati a partire dal presente', 'Che l’autobiografia non è uno strumento utile nel lavoro sociale', 'Che prima di usare un ricordo bisogna controllarlo con altre persone'], answer: 1, hint: 'La memoria funziona come una videocamera?', why: 'Il ricordo è una ricostruzione personale, non una registrazione meccanica.' },
                { q: 'Quale prodotto permette una maggiore distanza protettiva?', options: ['Un racconto orale davanti alla classe, uguale per tutti', 'Un racconto simbolico con un personaggio inventato', 'La lettura ad alta voce di una pagina del proprio diario', 'Una scheda con le date e i luoghi veri dell’episodio'], answer: 1, hint: 'In quale prodotto chi ascolta non sa che cosa è successo davvero?', why: 'La mediazione simbolica consente di lavorare sui significati senza esposizione diretta.' },
                { q: 'In che modo un episodio passato può essere utile alla progettazione?', options: ['Se fa emergere capacità, sostegni e strategie già usate', 'Se è un ricordo positivo, che mette di buon umore la persona', 'Se un adulto o un documento può confermare che è vero', 'Se viene raccontato in ordine, dall’inizio alla fine'], answer: 0, hint: 'Un progetto si appoggia sulle risorse. Dove le trovi in un ricordo?', why: 'Le risorse emerse dalla storia possono orientare obiettivi e sostegni futuri.' }
            ],
            openQuestions: ['Spiega perché la memoria autobiografica non coincide con una registrazione esatta del passato.', 'Indica tre regole necessarie per svolgere un’attività autobiografica in classe.', 'Fai un esempio di trasformazione simbolica di un’esperienza che protegga la riservatezza.'],
            openModels: ['La memoria sceglie, dimentica e riordina a partire da come stiamo oggi. Per questo lo stesso episodio può cambiare significato negli anni. Non vuol dire che la persona menta.', 'Esempi: si può sempre scegliere di non leggere; ciò che si ascolta non si racconta fuori, tranne quando qualcuno è in pericolo; non si commenta la vita degli altri. Le tue proteggono chi parla?', 'Esempio: chi ha cambiato scuola racconta di un albero trapiantato in un altro giardino. Restano la fatica e le radici nuove, non i nomi e i fatti. Dal tuo esempio si può risalire alla persona?'],
            teacher: 'Nel riepilogo mostra soltanto risposte prive di riferimenti personali riconoscibili.'
        },
        {
            id: 4,
            section: 'Infanzia e apprendimento',
            title: 'Seconda infanzia, gioco e peer tutoring',
            subtitle: 'Sviluppo, apprendimento attraverso il gioco e aiuto tra pari.',
            minutes: 30,
            chips: ['3-6 anni', 'gioco', 'peer tutoring'],
            intro: '<p>Nella seconda infanzia il bambino amplia linguaggio, movimento, autonomia e capacità di stare con gli altri. Il gioco permette di provare ruoli, regole, soluzioni e relazioni.</p>',
            theory: [
                ['Sviluppo integrato', '<p>Le aree motoria, cognitiva, linguistica, emotiva e sociale procedono in relazione. Costruire una torre richiede coordinazione, pianificazione, linguaggio e collaborazione.</p>'],
                ['Il ruolo del gioco', '<p>Nel gioco simbolico il bambino rappresenta situazioni e ruoli; nel gioco di regole impara ad attendere e negoziare; nel gioco costruttivo pianifica, prova e corregge.</p>'],
                ['Scaffolding', '<p>Il termine inglese <strong>scaffolding</strong> significa “impalcatura”: è un aiuto temporaneo e calibrato. L’adulto offre un indizio o mostra un passaggio, poi <span class="hl">riduce il sostegno quando aumenta l’autonomia</span>.</p>'],
                ['Peer tutoring', '<p>Nel <strong>peer tutoring</strong>, cioè l’aiuto strutturato tra pari, il tutor non consegna la soluzione. Formula domande, offre indizi, osserva il procedimento e chiede al compagno di spiegare.</p>']
            ],
            questions: [
                { q: 'Un bambino non sa rendere stabile la base di una costruzione. Quale intervento è scaffolding?', options: ['Costruire la base al posto suo, così può continuare con la parte più bella', 'Fargli guardare la larghezza dei pezzi e lasciarlo riprovare', 'Togliere i pezzi difficili e lasciare solo quelli che si incastrano bene', 'Mostrargli una torre già finita e chiedergli di farne una uguale'], answer: 1, hint: 'L’aiuto giusto lascia al bambino qualcosa da capire e da fare.', why: 'L’indizio sostiene il ragionamento senza sostituirsi all’azione.' },
                { q: 'Quando il sostegno dell’adulto dovrebbe diminuire?', options: ['Quando finisce il tempo previsto per l’attività', 'Quando il bambino riesce ad andare avanti da solo', 'Subito dopo il primo errore, per farlo ragionare', 'Alla fine dell’anno, quando si fa il bilancio'], answer: 1, hint: 'L’impalcatura si toglie quando il muro sta in piedi.', why: 'Lo scaffolding è temporaneo e si adatta alle competenze che emergono.' },
                { q: 'Quale attività coinvolge più aree di sviluppo?', options: ['Ripetere più volte una parola nuova finché la pronuncia è corretta', 'Giocare al negozio con ruoli, oggetti e finti pagamenti', 'Guardare con attenzione l’adulto che svolge un compito difficile', 'Copiare un disegno rispettando i colori e i contorni del modello'], answer: 1, hint: 'Conta le aree: movimento, linguaggio, pensiero, relazioni. Dove ci sono tutte?', why: 'Il gioco simbolico integra linguaggio, regole sociali, rappresentazione e coordinazione.' },
                { q: 'Nel peer tutoring il tutor fornisce subito tutte le risposte. Qual è il problema?', options: ['Che il compito finisce troppo presto e avanza del tempo', 'Che il compagno ha il risultato ma non sa come ci si arriva', 'Che il tutor parla troppo e il compagno si distrae', 'Che il docente non può più dare un voto all’attività'], answer: 1, hint: 'Domani il compagno avrà un compito simile e il tutor non ci sarà. Che cosa gli manca?', why: 'L’obiettivo è rendere l’altro capace di procedere.' },
                { q: 'Quale domanda del tutor favorisce maggiormente l’apprendimento?', options: ['«Vuoi che lo faccia io, così andiamo avanti?»', '«Qual è la risposta giusta, secondo te?»', '«Da quale informazione puoi partire, e perché?»', '«Fin qui hai capito tutto, sì o no?»'], answer: 2, hint: 'Cerca la domanda che fa raccontare il ragionamento, non solo il risultato.', why: 'La domanda fa esplicitare il procedimento senza fornire la soluzione.' },
                { q: 'A che cosa serve il confronto finale?', options: ['A stabilire chi ha lavorato più in fretta e con meno errori', 'A ricostruire strategie, difficoltà e scoperte di tutti e due', 'A correggere gli ultimi errori rimasti al compagno più debole', 'A sostituire la valutazione che dovrebbe fare il docente'], answer: 1, hint: 'Nel tutoraggio impara soltanto uno dei due?', why: 'La rielaborazione rende consapevoli i processi utilizzati.' }
            ],
            openQuestions: ['Definisci lo scaffolding e descrivi un esempio concreto.', 'Progetta un’attività di gioco per bambini di 3-6 anni indicando obiettivo, materiali e ruolo dell’adulto.', 'Spiega che cosa deve fare un tutor per aiutare senza sostituirsi al compagno.'],
            openModels: ['È un aiuto temporaneo, che si riduce quando cresce l’autonomia. Esempio: per allacciare le scarpe prima guido le mani, poi dico solo il passaggio, poi guardo. Nel tuo esempio si vede l’aiuto che diminuisce?', 'Esempio: il gioco del mercato. Obiettivo: fare a turno e chiedere con parole complete. Materiali: cassette, frutta finta, gettoni. L’adulto fa il primo cliente, poi si sposta e osserva. Nella tua attività che cosa fa l’adulto mentre i bambini giocano?', 'Fa domande, dà un indizio alla volta, aspetta e chiede di spiegare. Non prende la penna. Controllo finale: il compagno sa rifare l’esercizio da solo?'],
            teacher: 'Nelle risposte cerca la riduzione graduale dell’aiuto e la distinzione tra prodotto concluso e apprendimento.'
        },
        {
            id: 5,
            section: 'Dipendenze e servizi',
            title: 'Dipendenze, SerD e colloquio motivazionale',
            subtitle: 'Comprendere l’ambivalenza e costruire un percorso multiprofessionale.',
            minutes: 35,
            chips: ['dipendenze', 'SerD', 'colloquio motivazionale'],
            intro: '<p>La dipendenza non coincide con una semplice abitudine. Comporta perdita di controllo, priorità crescente attribuita alla sostanza o al comportamento e prosecuzione nonostante conseguenze negative.</p>',
            theory: [
                ['Il Servizio per le Dipendenze', '<p>Il <strong>SerD</strong> è il Servizio per le Dipendenze. Accoglie, valuta e costruisce percorsi personalizzati attraverso competenze sanitarie, psicologiche, educative e sociali.</p>'],
                ['Le fasi del cambiamento', '<p>La persona può non riconoscere il problema, iniziare a valutarlo, prepararsi, agire o cercare di mantenere il cambiamento. Una ricaduta non cancella il percorso: va analizzata per comprendere rischi e sostegni necessari.</p>'],
                ['Ambivalenza', '<p>L’ambivalenza è la presenza contemporanea di ragioni per cambiare e ragioni per non cambiare. Pressioni e giudizi possono aumentare la resistenza; domande e ascolto aiutano a esprimere entrambe le parti.</p>'],
                ['Le abilità OARS', '<p><strong>OARS</strong> è un acronimo inglese: <strong>Open questions</strong> (domande aperte), <strong>Affirmations</strong> (riconoscimenti), <strong>Reflective listening</strong> (ascolto riflessivo) e <strong>Summaries</strong> (sintesi). Sono strumenti per comprendere e far emergere il punto di vista della persona.</p>']
            ],
            questions: [
                { q: 'Quale elemento distingue più chiaramente una dipendenza da un’abitudine?', options: ['Il fatto che il comportamento si ripete tutti i giorni, alla stessa ora', 'La perdita di controllo: si continua nonostante i danni', 'Il fatto che familiari e amici non sono d’accordo e lo dicono', 'La presenza di una sostanza vietata dalla legge'], answer: 1, hint: 'Anche il caffè del mattino è quotidiano. Che cosa cambia in una dipendenza?', why: 'La dipendenza riguarda controllo, priorità e conseguenze.' },
                { q: 'Una persona riconosce alcuni danni ma teme di perdere l’unico modo con cui si calma. Questa posizione esprime:', options: ['Assenza di consapevolezza: non vede ancora il problema', 'Ambivalenza: una parte vuole cambiare e una no', 'Decisione già presa: è pronta a cominciare il percorso', 'Mancanza di motivazione, che difficilmente cambierà'], answer: 1, hint: 'Nella frase ci sono due spinte opposte. Come si chiama?', why: 'Sono presenti ragioni per cambiare e ragioni per mantenere il comportamento.' },
                { q: 'Quale domanda è realmente aperta?', options: ['«Da quanto tempo hai smesso, e hai mai avuto ricadute?»', '«Non pensi che, per il bene di tutti, dovresti cambiare?»', '«Che cosa ti preoccupa e che cosa temi di perdere?»', '«Sei d’accordo con quello che ti ha consigliato il medico?»'], answer: 2, hint: 'Prova a rispondere alle quattro domande. A quali basta una parola? Quale ti dice già che cosa pensare?', why: 'La domanda invita a esplorare entrambe le parti dell’ambivalenza.' },
                { q: 'Quale frase è ascolto riflessivo?', options: ['«Devi capire che così non puoi continuare: lo dico per te»', '«Una parte di te vuole cambiare, un’altra teme di non farcela»', '«Perché non segui le indicazioni che ti abbiamo dato?»', '«Adesso ti spiego io qual è il vero problema, ascoltami bene»'], answer: 1, hint: 'L’ascolto riflessivo rimanda alla persona ciò che ha detto lei. Quale frase lo fa?', why: 'La frase restituisce il significato ascoltato e permette di correggerlo.' },
                { q: 'Qual è una caratteristica del SerD?', options: ['Un trattamento uguale per tutti, stabilito da un protocollo', 'Un percorso costruito sulla persona da più professionisti', 'Il ricovero obbligatorio nelle prime settimane del percorso', 'La separazione dalla famiglia e dagli amici di prima'], answer: 1, hint: 'Rileggi la spiegazione sul SerD: quante competenze ci lavorano?', why: 'Il servizio integra valutazioni e interventi in un progetto personalizzato.' },
                { q: 'Dopo una ricaduta, quale risposta è più coerente?', options: ['Considerare fallito il percorso e ricominciare tutto da zero', 'Capire che cosa è successo e rivedere rischi e sostegni', 'Interrompere il servizio finché la persona non è più motivata', 'Aumentare subito i controlli, senza discuterne con la persona'], answer: 1, hint: 'Una ricaduta porta anche un’informazione. Come la si usa?', why: 'La ricaduta può fornire informazioni utili per modificare il percorso.' }
            ],
            openQuestions: ['Definisci l’ambivalenza e costruisci un esempio collegato a un cambiamento.', 'Scrivi una domanda aperta e una frase di ascolto riflessivo per una persona incerta sul cambiamento.', 'Spiega perché il SerD richiede un lavoro multiprofessionale.'],
            openModels: ['È avere insieme ragioni per cambiare e ragioni per non cambiare. Esempio: «Vorrei usare meno il telefono la sera, ma è l’unico momento in cui sento gli amici». Nel tuo esempio si leggono tutte e due le parti?', 'Domanda aperta: «Com’è una giornata in cui va meglio?». Ascolto riflessivo: «Sei stanco di questa situazione e insieme hai paura di non farcela». La tua domanda si può chiudere con un sì? Allora riscrivila.', 'Perché la dipendenza tocca salute, emozioni, famiglia, lavoro e soldi. Servono medico, infermiere, psicologo, educatore e assistente sociale. Nella tua risposta ogni figura ha un compito suo?'],
            teacher: 'Evidenzia la differenza tra convincere la persona e aiutarla a formulare motivazioni proprie.'
        },
        {
            id: 6,
            section: 'Strumenti digitali',
            title: 'Intelligenza artificiale: funzionamento e verifica',
            subtitle: 'Comprendere che cosa produce un sistema generativo e come controllarne i risultati.',
            minutes: 30,
            chips: ['intelligenza artificiale', 'fonti', 'responsabilità'],
            intro: '<p>Un sistema di intelligenza artificiale generativa produce testi o immagini calcolando quali elementi sono probabili in base ai dati e al modello utilizzato. Un risultato può essere ben scritto e tuttavia contenere errori, omissioni o informazioni inventate.</p>',
            theory: [
                ['Dati e modello', '<p>Il sistema apprende regolarità da grandi quantità di dati e usa un modello per generare un risultato. Non possiede esperienza personale né comprende il mondo come una persona.</p>'],
                ['Errore plausibile e distorsione', '<p>Un’informazione inventata ma credibile viene spesso chiamata <strong>allucinazione</strong>. Un <strong>bias</strong> è una distorsione sistematica che può derivare dai dati o dalle scelte di progettazione.</p>'],
                ['Verificare una risposta', '<p>Ogni affermazione importante va confrontata con fonti esterne attendibili. Si controllano autore, data, documento originale e coerenza tra più fonti. Chiedere allo stesso sistema “sei sicuro?” non è una verifica indipendente.</p>'],
                ['Uso scolastico responsabile', '<p>L’intelligenza artificiale può aiutare a formulare esempi o revisionare un testo. Lo studente deve comprendere il contenuto, dichiarare l’uso quando richiesto, proteggere dati personali e rielaborare il risultato.</p>']
            ],
            questions: [
                { q: 'Perché un testo generato può sembrare autorevole ma contenere errori?', options: ['Mette insieme parole probabili, senza controllare se sono vere', 'Usa soltanto fonti vecchie, che nessuno ha più aggiornato', 'Non riesce a scrivere frasi complete e quindi si confonde', 'Sbaglia nei testi lunghi, mentre in quelli brevi è affidabile'], answer: 0, hint: 'Come nasce il testo: cercando in un archivio o calcolando che cosa viene dopo?', why: 'La fluidità linguistica non garantisce che le informazioni corrispondano a fonti reali.' },
                { q: 'Quale controllo è indipendente dal sistema?', options: ['Chiedere al sistema se è sicuro e farsi spiegare il motivo', 'Cercare il documento originale e una fonte attendibile', 'Rigenerare la risposta più volte e vedere se resta uguale', 'Valutare se lo stile è preciso, tecnico e senza errori'], answer: 1, hint: 'Tre controlli restano dentro lo stesso sistema. Quale ne esce?', why: 'La verifica deve utilizzare una fonte esterna e identificabile.' },
                { q: 'Che cosa indica il termine bias?', options: ['Un errore di battitura che il sistema ripete più volte', 'Una distorsione che si ripete e nasce dai dati o dalle scelte', 'Una citazione corretta, con autore, data e pagina', 'Il tempo che il sistema impiega per generare un testo'], answer: 1, hint: 'Pensa a un sistema allenato quasi solo su foto di persone giovani. Che cosa gli succede con gli anziani?', why: 'Il bias può produrre risultati sbilanciati in modo ricorrente.' },
                { q: 'Quale informazione non dovrebbe essere inserita in un sistema pubblico?', options: ['Una definizione copiata dal manuale, con l’autore', 'Un caso con dati che fanno riconoscere una persona', 'Una domanda generale sul funzionamento di un servizio', 'Un testo inventato da te per fare una prova'], answer: 1, hint: 'Quale informazione, se uscisse di lì, farebbe male a qualcuno?', why: 'I dati personali o sensibili non vanno trasmessi senza protezione adeguata.' },
                { q: 'Quale uso mostra una reale rielaborazione?', options: ['Copiare il primo testo e aggiungere il proprio nome', 'Confrontarlo con le fonti, correggerlo e dire perché', 'Cambiare alcune parole, così non sembra più copiato', 'Usarlo senza dirlo, dopo averlo letto con attenzione'], answer: 1, hint: 'Dopo la rielaborazione devi saper difendere ogni frase. In quale caso ci riesci?', why: 'Rielaborare significa comprendere, verificare e assumersi la responsabilità del prodotto.' }
            ],
            openQuestions: ['Spiega la differenza tra una risposta plausibile e una risposta verificata.', 'Descrivi i passaggi con cui controlleresti un’affermazione prodotta dall’intelligenza artificiale.', 'L’affermazione “se il testo è scritto bene, l’informazione è affidabile” è scorretta: spiega perché e riscrivila.'],
            openModels: ['Plausibile: sembra vera, perché è scritta bene. Verificata: è stata confrontata con una fonte esterna che si può nominare. La prima riguarda la forma, la seconda il controllo.', 'Un ordine possibile: isolo l’affermazione, cerco il documento originale, guardo autore e data, confronto una seconda fonte, correggo o tolgo. Se nei tuoi passaggi c’è «chiedo conferma allo stesso sistema», quello non è un controllo.', 'È scorretta perché il sistema scrive bene anche quando inventa. Riscritta: «Un testo scritto bene può contenere errori: l’informazione è affidabile solo dopo il confronto con una fonte».'],
            teacher: 'Chiedi di indicare fonti e modifiche effettuate, non dichiarazioni generiche sul corretto uso.'
        },
        {
            id: 7,
            section: 'Casi',
            title: 'Analisi di un caso',
            subtitle: 'Distinguere dati e ipotesi, individuare bisogni e risorse, formulare un progetto.',
            minutes: 35,
            chips: ['analisi', 'progettazione', 'motivazione delle scelte'],
            intro: '<p>Per analizzare un caso occorre distinguere i dati disponibili dalle ipotesi, riconoscere bisogni e risorse, indicare ciò che manca e motivare ogni proposta.</p>',
            theory: [
                ['Dati e ipotesi', '<p>I dati sono ciò che viene osservato o riferito nel caso. Le ipotesi sono spiegazioni possibili e devono essere presentate come tali. Una stessa informazione può sostenere più ipotesi.</p>'],
                ['Bisogni, risorse e informazioni mancanti', '<p>L’analisi considera le dimensioni bio-psico-sociali, ma cerca anche capacità, desideri e sostegni presenti. Prima di proporre un intervento si indicano i dati ancora da raccogliere.</p>'],
                ['Rete e progetto', '<p>Ogni risorsa proposta deve avere una funzione precisa. L’obiettivo descrive il cambiamento atteso; le azioni indicano chi fa che cosa; gli indicatori permettono di verificare il percorso.</p>']
            ],
            teacher: 'Confronta dati selezionati, ipotesi e informazioni mancanti prima di discutere gli interventi.'
        }
    ];

    const cases = [
        { tag: 'Seconda infanzia', title: 'La torre che non parte', text: 'In una sezione 3-6 anni, una bambina osserva gli altri costruire ma non tocca i materiali. Quando l’adulto le propone di iniziare insieme, dice “non sono capace”. La famiglia riferisce che a casa costruisce spesso con scatole e cuscini.', model: '<p><strong>Dato:</strong> dice «non sono capace»; a casa costruisce spesso. <strong>Ipotesi:</strong> forse teme il giudizio degli altri, più che il compito. <strong>Manca:</strong> che cosa succede se le si propone di costruire con un solo compagno?</p><p><strong>Risorsa:</strong> sa già costruire con scatole e cuscini. <strong>Obiettivo possibile:</strong> «Entro tre settimane mette almeno un pezzo in una costruzione comune, in due giorni su cinque». Primo passo: portare in sezione scatole come quelle di casa. <strong>Verifica:</strong> l’educatrice segna i giorni in cui tocca i materiali.</p>' },
        { tag: 'SerD', title: 'Sono qui, ma non prometto niente', text: 'Una persona arriva al Servizio per le Dipendenze dopo pressioni familiari. Riconosce che l’uso ha creato problemi sul lavoro, ma dice di non voler essere etichettata. Accetta un primo colloquio purché nessuno decida al suo posto.', model: '<p><strong>Dato:</strong> riconosce problemi sul lavoro e accetta un primo colloquio. <strong>Ipotesi:</strong> è ambivalente; teme l’etichetta più del servizio. <strong>Manca:</strong> che cosa vorrebbe che cambiasse lei, non la famiglia.</p><p><strong>Risorsa:</strong> è venuta e ha posto una condizione chiara. <strong>Obiettivo possibile:</strong> «Entro un mese partecipa a tre colloqui e indica un cambiamento che le interessa». «Smettere subito» non è un obiettivo concordato con lei. <strong>Verifica:</strong> colloqui fatti e parole sue, rilette insieme.</p>' },
        { tag: 'Domiciliarità', title: 'Dopo la caduta', text: 'Una persona anziana è tornata a casa dopo una caduta. Cammina con prudenza, ha smesso di frequentare il circolo e il figlio passa solo nel fine settimana. Vuole restare nella propria abitazione e rifiuta l’idea di essere un peso.', model: '<p><strong>Dato:</strong> cammina con prudenza e non va più al circolo. <strong>Ipotesi:</strong> forse ha paura di cadere di nuovo. <strong>Manca:</strong> che cosa dice il medico sul cammino? Le manca il circolo?</p><p><strong>Risorsa:</strong> vuole restare a casa e aveva dei legami. <strong>Obiettivo possibile:</strong> «Entro sei settimane torna al circolo una volta a settimana, accompagnata». La rete: medico, assistente sociale, figlio, un amico del circolo. <strong>Verifica:</strong> uscite fatte e come si è sentita.</p>' },
        { tag: 'Peer tutoring', title: 'Il tutor troppo veloce', text: 'Durante un’attività con una classe più giovane, il tutor dà subito tutte le risposte. Il gruppo completa il compito in fretta, ma quando deve spiegare il procedimento non sa farlo.', model: '<p><strong>Dato:</strong> il compito è finito in fretta, ma il gruppo non sa spiegarlo. <strong>Ipotesi:</strong> forse il tutor crede che aiutare sia dare la risposta. <strong>Manca:</strong> che cosa gli era stato chiesto prima di cominciare?</p><p><strong>Risorsa:</strong> il tutor conosce bene il contenuto. <strong>Obiettivo possibile:</strong> «Nei prossimi due incontri ogni compagno spiega un passaggio con parole sue». Primo passo: dare al tutor tre domande da usare al posto delle risposte. <strong>Verifica:</strong> chi ha spiegato, e che cosa.</p>' }
    ];

    // Tentativi sbagliati di questa visita: al primo errore l'alunno riceve un indizio, dal secondo la spiegazione (29/12/2026).
    const tentativi = {};
    const MINIMO_CONFRONTO = 15;
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
    const route = missions.map(mission => mission.id);
    let state = loadState();
    let teacherMode = false;
    let teacherClass = '';
    let timerSeconds = 0;
    let timerHandle = null;
    let toastHandle = null;

    function defaultState() { return { current: 0, answers: {}, openAnswers: {}, completed: {}, caseIndex: 0, case: {} }; }
    function loadState() {
        if (vistaCorrezione) return defaultState();
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            return stored && typeof stored === 'object' ? { ...defaultState(), ...stored } : defaultState();
        } catch { return defaultState(); }
    }
    function saveState({ remote = true } = {}) {
        if (vistaCorrezione) return;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        if (remote) document.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function openQuestionLabels() {
        const labels = {};
        missions.forEach(mission => { if (mission.openQuestions) labels[mission.id] = [...mission.openQuestions]; });
        return labels;
    }
    function buildProgressMeta(source = state) {
        const completed = route.filter(id => source.completed?.[id]).length;
        let answered = 0, correct = 0;
        Object.entries(source.answers || {}).forEach(([key, value]) => {
            const [missionId, questionIndex] = key.split('-').map(Number);
            const question = missions[missionId]?.questions?.[questionIndex];
            if (!question) return;
            answered += 1;
            if (Number(value) === question.answer) correct += 1;
        });
        return { campiCompilati: completed, totale: route.length, percentuale: Math.round(completed / route.length * 100), missioniComplete: completed, missioniTotali: route.length, risposte: answered, risposteCorrette: correct, accuratezza: answered ? Math.round(correct / answered * 100) : 0, percorso: 'Ripasso del terzo anno', missioneCorrente: Number(source.current) + 1 };
    }
    function snapshotProgress() {
        return { _activity: 'ripasso-terzo-anno', _version: 2, current: state.current, answers: { ...state.answers }, openAnswers: JSON.parse(JSON.stringify(state.openAnswers || {})), openQuestionLabels: openQuestionLabels(), completed: { ...state.completed }, caseIndex: state.caseIndex, case: { ...state.case }, _meta: buildProgressMeta(state) };
    }
    function restoreProgress(saved) {
        if (!saved || typeof saved !== 'object') return;
        if (saved._activity === 'ripasso-terzo-anno' && Number(saved._version) !== 2) {
            state = defaultState();
            saveState({ remote: false });
            renderMission();
            return;
        }
        state = { ...defaultState(), current: missions[Number(saved.current)] ? Number(saved.current) : 0, answers: saved.answers && typeof saved.answers === 'object' ? saved.answers : {}, openAnswers: saved.openAnswers && typeof saved.openAnswers === 'object' ? saved.openAnswers : {}, completed: saved.completed && typeof saved.completed === 'object' ? saved.completed : {}, caseIndex: Number.isInteger(Number(saved.caseIndex)) ? Number(saved.caseIndex) : 0, case: saved.case && typeof saved.case === 'object' ? saved.case : {} };
        saveState({ remote: false });
        renderMission();
    }
    window.MORipassoProgress = { snapshot: snapshotProgress, restore: restoreProgress };

    function escapeHtml(value) { return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function showToast(message) {
        const toast = $('#toast');
        toast.textContent = message;
        toast.classList.add('show');
        clearTimeout(toastHandle);
        toastHandle = setTimeout(() => toast.classList.remove('show'), 2200);
    }
    function renderNavigation() {
        let currentSection = '';
        $('#missionNav').innerHTML = missions.map(mission => {
            const section = mission.section !== currentSection ? `<div class="nav-section">${mission.section}</div>` : '';
            currentSection = mission.section;
            const done = Boolean(state.completed[mission.id]);
            return `${section}<button type="button" class="mission-link${mission.id === state.current ? ' active' : ''}${done ? ' done' : ''}" data-mission="${mission.id}"><span class="nav-number">${done ? '✓' : String(mission.id + 1).padStart(2, '0')}</span><span class="nav-title">${mission.title}</span></button>`;
        }).join('');
        $$('.mission-link').forEach(button => button.addEventListener('click', () => goToMission(Number(button.dataset.mission))));
        updateProgress();
    }
    function updateProgress() {
        const done = route.filter(id => state.completed[id]).length;
        const percentage = Math.round(done / route.length * 100);
        $('#progressPercent').textContent = `${percentage}%`;
        $('#progressLabel').textContent = `${done} di ${route.length} argomenti`;
        $('#progressBar').style.width = `${percentage}%`;
    }
    function missionHeader(mission) {
        return `<header class="mission-head"><div class="mission-index">${String(mission.id + 1).padStart(2, '0')}</div><div><p class="kicker">${mission.section}</p><h1>${mission.title}</h1><p>${mission.subtitle}</p><div class="mission-meta"><span class="meta-chip time">${mission.minutes} minuti</span>${mission.chips.map(chip => `<span class="meta-chip">${chip}</span>`).join('')}</div></div></header>`;
    }
    function renderContent(mission) {
        return `<section class="lesson-content"><div class="lesson-intro">${mission.intro}</div><div class="theory-cards">${mission.theory.map(item => `<article class="theory-card"><h2>${item[0]}</h2>${item[1]}</article>`).join('')}</div></section>`;
    }
    function renderQuestion(mission, question, index) {
        const key = `${mission.id}-${index}`;
        const selected = state.answers[key];
        const answered = selected !== undefined;
        const correct = selected === question.answer;
        // La posizione della risposta giusta varia da una domanda all'altra: prima era quasi sempre la B (29/12/2026).
        // Cambia solo l'ordine sullo schermo: nel salvataggio resta l'indice originale.
        const order = question.options.map((_, optionIndex) => optionIndex);
        const place = [2, 0, 3, 1, 3, 0, 1, 2][(mission.id * 3 + index) % 8] % order.length;
        [order[question.answer], order[place]] = [order[place], order[question.answer]];
        const options = order.map((optionIndex, position) => {
            const option = question.options[optionIndex];
            const classes = ['option-button'];
            if (selected === optionIndex) classes.push('selected');
            if ((teacherMode || (vistaCorrezione && answered)) && optionIndex === question.answer) classes.push('answer');
            return `<button type="button" class="${classes.join(' ')}" data-question="${index}" data-option="${optionIndex}"${vistaCorrezione ? ' disabled' : ''}><span>${String.fromCharCode(65 + position)}</span>${option}</button>`;
        }).join('');
        const feedback = answered ? `<p class="feedback ${correct ? 'ok' : 'no'}"><strong>${correct ? 'Risposta corretta.' : 'Non ancora.'}</strong> ${correct || teacherMode || vistaCorrezione ? question.why : (tentativi[key] >= 2 ? `${question.why} Scegli di nuovo.` : `${question.hint} Scegli di nuovo.`)}</p>` : '';
        return `<article class="question-card${answered ? (correct ? ' correct' : ' incorrect') : ''}"><p class="question-text">${index + 1}. ${question.q}</p><div class="options">${options}</div>${feedback}</article>`;
    }
    function renderModel(content) {
        return `<details class="confronto"><summary>Confronta dopo aver scritto</summary>${content}</details><p class="avviso-confronto" role="status"></p>`;
    }
    function bindModels() {
        $$('.confronto > summary').forEach(summary => summary.addEventListener('click', event => {
            const box = summary.parentElement;
            const notice = box.nextElementSibling;
            if (box.open || teacherMode || vistaCorrezione) return;
            const fields = $$('textarea', box.closest('.open-question, .case-form'));
            // Nel caso serve più lavoro prima del confronto: almeno tre caselle scritte.
            const needed = fields.length > 1 ? 3 : 1;
            if (fields.filter(field => field.value.trim().length >= MINIMO_CONFRONTO).length >= needed) { notice.textContent = ''; return; }
            event.preventDefault();
            notice.textContent = needed > 1 ? 'Prima scrivi almeno tre risposte sul caso. Poi potrai confrontarle.' : 'Prima scrivi la tua risposta, anche provvisoria. Poi potrai confrontarla.';
        }));
    }
    function renderOpenQuestions(mission) {
        const saved = Array.isArray(state.openAnswers[mission.id]) ? state.openAnswers[mission.id] : [];
        return `<section class="open-questions"><div class="section-heading"><h2>Domande aperte</h2><p>Rispondi con definizioni complete, esempi pertinenti e motivazioni.</p></div><div class="open-question-list">${mission.openQuestions.map((question, index) => `<div class="open-question"><label for="open-${mission.id}-${index}"><strong>${index + 1}. ${question}</strong></label><textarea id="open-${mission.id}-${index}" class="open-answer" data-open-index="${index}" placeholder="Scrivi una risposta completa…">${escapeHtml(saved[index] || '')}</textarea>${renderModel(`<p>${mission.openModels[index]}</p>`)}</div>`).join('')}</div></section>`;
    }
    function renderStandardMission(mission) {
        const answerCount = mission.questions.filter((_, index) => state.answers[`${mission.id}-${index}`] !== undefined).length;
        return `<article class="mission" data-mission-id="${mission.id}">${missionHeader(mission)}${renderContent(mission)}<section class="quiz-section"><div class="section-heading"><div><h2>Domande a scelta multipla</h2><p>Leggi tutte le alternative prima di rispondere.</p></div><span class="activity-score">${answerCount}/${mission.questions.length}</span></div><div class="question-list">${mission.questions.map((question, index) => renderQuestion(mission, question, index)).join('')}</div></section>${renderOpenQuestions(mission)}<div class="teacher-note"><strong>Indicazione per il docente</strong><br>${mission.teacher}</div></article>`;
    }
    function renderMission() {
        const mission = missions[state.current] || missions[0];
        state.current = mission.id;
        resetTimer(mission.minutes);
        $('#missionMount').innerHTML = mission.id === missions.length - 1 ? renderCaseMission(mission) : renderStandardMission(mission);
        bindMissionEvents(mission);
        updateFooterButtons();
        renderNavigation();
    }
    function bindMissionEvents(mission) {
        $$('.option-button').forEach(button => button.addEventListener('click', () => {
            const key = `${mission.id}-${button.dataset.question}`;
            const scelta = Number(button.dataset.option);
            if (scelta !== mission.questions[Number(button.dataset.question)].answer) tentativi[key] = (tentativi[key] || 0) + 1;
            state.answers[key] = scelta;
            updateMissionCompletion(mission);
            saveState();
            renderMission();
        }));
        $$('.open-answer').forEach(textarea => textarea.addEventListener('input', () => {
            if (!Array.isArray(state.openAnswers[mission.id])) state.openAnswers[mission.id] = [];
            state.openAnswers[mission.id][Number(textarea.dataset.openIndex)] = textarea.value;
            updateMissionCompletion(mission);
            saveState();
            updateProgress();
        }));
        const nuovoCaso = $('#newCaseButton');
        if (nuovoCaso) {
            nuovoCaso.disabled = vistaCorrezione;
            nuovoCaso.addEventListener('click', generateNewCase);
        }
        bindModels();
        $('#checkCaseButton')?.addEventListener('click', checkCaseWork);
        $$('.case-input').forEach(input => input.addEventListener('input', saveCaseForm));
    }
    function updateMissionCompletion(mission) {
        if (!mission.questions) return;
        const quizComplete = mission.questions.every((_, index) => state.answers[`${mission.id}-${index}`] !== undefined);
        const open = Array.isArray(state.openAnswers[mission.id]) ? state.openAnswers[mission.id] : [];
        const openComplete = mission.openQuestions.every((_, index) => String(open[index] || '').trim().length >= 20);
        const complete = quizComplete && openComplete;
        if (complete && !state.completed[mission.id]) showToast('Hai risposto a tutto. Adesso rileggi e confronta.');
        state.completed[mission.id] = complete;
    }

    function renderCaseMission(mission) {
        const currentCase = cases[state.caseIndex % cases.length];
        const c = state.case || {};
        const needs = ['biologico', 'psicologico', 'sociale', 'informazioni mancanti'];
        const roles = ['area sanitaria', 'area psicologica', 'area sociale', 'area educativa/assistenziale', 'rete informale'];
        return `<article class="mission" data-mission-id="${mission.id}">${missionHeader(mission)}${renderContent(mission)}<section class="case-work"><article class="case-card"><span class="case-tag">${currentCase.tag}</span><h2>${currentCase.title}</h2><p>${currentCase.text}</p><button class="primary-button" id="newCaseButton" type="button">Cambia caso ↻</button></article><div class="case-form">
            <div class="case-field"><label for="caseFacts"><strong>1. Quali sono i dati presenti nel testo?</strong></label><textarea class="case-input" id="caseFacts" placeholder="Riporta fatti e parole del caso, senza interpretazioni.">${escapeHtml(c.facts || '')}</textarea></div>
            <div class="case-field"><strong>2. Quali dimensioni devono essere considerate?</strong><div class="check-grid">${needs.map(option => `<label><input class="case-input" type="checkbox" name="needs" value="${option}" ${(c.needs || []).includes(option) ? 'checked' : ''}> ${option}</label>`).join('')}</div></div>
            <div class="case-field"><label for="caseNeeds"><strong>3. Indica bisogni, risorse e almeno un’ipotesi.</strong></label><textarea class="case-input" id="caseNeeds" placeholder="Distingui ciò che sai da ciò che stai ipotizzando.">${escapeHtml(c.needsResources || '')}</textarea></div>
            <div class="case-field"><label for="caseMissing"><strong>4. Quali informazioni mancano prima di decidere?</strong></label><textarea class="case-input" id="caseMissing" placeholder="Scrivi domande precise da rivolgere alla persona o alla rete.">${escapeHtml(c.missing || '')}</textarea></div>
            <div class="case-field"><strong>5. Quali componenti della rete potrebbero essere coinvolte?</strong><div class="check-grid">${roles.map(option => `<label><input class="case-input" type="checkbox" name="roles" value="${option}" ${(c.roles || []).includes(option) ? 'checked' : ''}> ${option}</label>`).join('')}</div></div>
            <div class="case-field"><label for="caseNetwork"><strong>6. Motiva la funzione delle risorse scelte.</strong></label><textarea class="case-input" id="caseNetwork" placeholder="Per ogni risorsa indica il contributo possibile e i limiti.">${escapeHtml(c.network || '')}</textarea></div>
            <div class="case-field"><label for="caseObjective"><strong>7. Formula un obiettivo verificabile e il primo intervento.</strong></label><textarea class="case-input" id="caseObjective" placeholder="Cambiamento atteso, indicatore, tempo, azione e responsabilità.">${escapeHtml(c.objective || '')}</textarea></div>
            <div class="case-field"><label for="caseEvaluation"><strong>8. Come verificheresti il percorso?</strong></label><textarea class="case-input" id="caseEvaluation" placeholder="Indica che cosa osservare, quando e con chi.">${escapeHtml(c.evaluation || '')}</textarea></div>
            <button class="primary-button" id="checkCaseButton" type="button">Controlla se hai scritto tutto</button>${c.result ? `<div class="case-result">${c.result}</div>` : ''}${renderModel(`${currentCase.model}<p>È una lettura possibile, non l’unica. Hai proposto altro? Va bene, se lo sai motivare con i dati del caso.</p>`)}</div></section><div class="teacher-note"><strong>Indicazione per il docente</strong><br>${mission.teacher}</div></article>`;
    }
    function saveCaseForm() {
        state.case = { ...state.case, needs: $$('input[name="needs"]:checked').map(input => input.value), roles: $$('input[name="roles"]:checked').map(input => input.value), facts: $('#caseFacts')?.value || '', needsResources: $('#caseNeeds')?.value || '', missing: $('#caseMissing')?.value || '', network: $('#caseNetwork')?.value || '', objective: $('#caseObjective')?.value || '', evaluation: $('#caseEvaluation')?.value || '', result: '' };
        saveState();
    }
    function checkCaseWork() {
        saveCaseForm();
        const checks = [[state.case.facts.trim().length >= 35, 'dati del caso'], [state.case.needs.length >= 2, 'almeno due dimensioni'], [state.case.needsResources.trim().length >= 45, 'bisogni, risorse e ipotesi'], [state.case.missing.trim().length >= 30, 'informazioni mancanti'], [state.case.roles.length >= 2, 'almeno due componenti della rete'], [state.case.network.trim().length >= 35, 'motivazione della rete'], [state.case.objective.trim().length >= 50, 'obiettivo e primo intervento'], [state.case.evaluation.trim().length >= 30, 'modalità di verifica']];
        const missing = checks.filter(([ok]) => !ok).map(([, label]) => label);
        state.case.result = missing.length ? `Completa ancora: ${missing.join('; ')}.` : 'Hai scritto in tutte le parti. La pagina controlla che ci siano, non che siano giuste: per quello usa il confronto qui sotto.';
        state.completed[missions.length - 1] = missing.length === 0;
        saveState();
        renderMission();
    }
    function generateNewCase() { state.caseIndex = (state.caseIndex + 1) % cases.length; state.case = {}; state.completed[missions.length - 1] = false; saveState(); renderMission(); }
    function goToMission(id) { if (!missions[id]) return; state.current = id; saveState(); $('#classResultsPanel').hidden = true; renderMission(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    function updateFooterButtons() {
        const position = route.indexOf(state.current);
        $('#prevMission').disabled = position <= 0;
        $('#nextMission').disabled = position >= route.length - 1;
        $('#nextMission').textContent = position === route.length - 1 ? 'Fine del ripasso' : (position === route.length - 2 ? 'Vai al caso →' : 'Argomento successivo →');
        $('#prevMission').onclick = () => position > 0 && goToMission(route[position - 1]);
        $('#nextMission').onclick = () => position < route.length - 1 && goToMission(route[position + 1]);
    }
    function resetTimer(minutes) { clearInterval(timerHandle); timerHandle = null; timerSeconds = minutes * 60; drawTimer(); $('#timerToggle').textContent = 'Avvia'; }
    function drawTimer() { const minutes = Math.floor(Math.max(0, timerSeconds) / 60); const seconds = Math.max(0, timerSeconds) % 60; $('#timerDisplay').textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`; }
    function toggleTimer() {
        if (timerHandle) { clearInterval(timerHandle); timerHandle = null; $('#timerToggle').textContent = 'Riprendi'; return; }
        $('#timerToggle').textContent = 'Pausa';
        timerHandle = setInterval(() => { timerSeconds -= 1; drawTimer(); if (timerSeconds <= 0) { clearInterval(timerHandle); timerHandle = null; $('#timerToggle').textContent = 'Finito'; showToast('Tempo concluso. Completa la risposta in corso.'); } }, 1000);
    }

    // Stessa password e sessione dell'Area docente, verificate dal database (assets/docente-accesso.js)
    function docenteSessionValid() { return Boolean(window.MODocente && window.MODocente.attivo()); }
    async function verificaDocente() {
        if (!window.MODocente) { alert('Accesso docente non disponibile: ricarica la pagina.'); return false; }
        return window.MODocente.assicura('Modalità docente / LIM.\n\nInserisci la password dell\'Area docente:');
    }
    function pagePathNormalized() { let path = location.pathname.split('?')[0].split('#')[0]; if (path.startsWith('/metodologieoperative/')) path = path.slice('/metodologieoperative'.length); return path; }
    async function fetchClassRows(classCode) {
        const records = ((await window.MODocente.chiama('progress_docente_classe', { p_class_code: classCode, p_page_path: pagePathNormalized() })) || [])
            .sort((x, y) => String(y.updated_at || '').localeCompare(String(x.updated_at || '')));
        return records.map(record => { let data = record.data; if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = {}; } } return { ...record, data: data && typeof data === 'object' ? data : {} }; });
    }
    function classOverview(rows) {
        let completed = 0, total = 0, answered = 0, correct = 0;
        rows.forEach(({ data }) => { const meta = data._meta || {}; completed += Number(meta.missioniComplete || 0); total += Number(meta.missioniTotali || 0); Object.entries(data.answers || {}).forEach(([key, value]) => { const [missionId, questionIndex] = key.split('-').map(Number); const question = missions[missionId]?.questions?.[questionIndex]; if (!question) return; answered += 1; if (Number(value) === question.answer) correct += 1; }); });
        return { progress: total ? Math.round(completed / total * 100) : 0, accuracy: answered ? Math.round(correct / answered * 100) : 0 };
    }
    function renderTextResponses(title, values) { if (!values.length) return `<h3>${escapeHtml(title)}</h3><p class="class-results-meta">Nessuna risposta salvata.</p>`; return `<h3>${escapeHtml(title)} <span class="class-results-meta">${values.length} risposte</span></h3><ul class="class-note-list">${values.slice(0, 16).map(value => `<li>${escapeHtml(value)}</li>`).join('')}</ul>`; }
    function renderClassQuestions(rows, mission) {
        if (!mission.questions) return '';
        return mission.questions.map((question, index) => { let answered = 0, correct = 0; rows.forEach(({ data }) => { const value = data.answers?.[`${mission.id}-${index}`]; if (value === undefined) return; answered += 1; if (Number(value) === question.answer) correct += 1; }); const percentage = answered ? Math.round(correct / answered * 100) : 0; return `<article class="class-question-result"><p><strong>${index + 1}. ${escapeHtml(question.q)}</strong><br><span class="class-results-meta">${answered}/${rows.length} risposte · ${percentage}% corrette</span></p><div class="class-result-bar"><span style="width:${percentage}%"></span></div></article>`; }).join('');
    }
    function renderClassOpenAnswers(rows, mission) {
        if (mission.id === missions.length - 1) {
            return [['Dati individuati', 'facts'], ['Bisogni, risorse e ipotesi', 'needsResources'], ['Informazioni mancanti', 'missing'], ['Motivazione della rete', 'network'], ['Obiettivo e intervento', 'objective'], ['Verifica', 'evaluation']].map(([label, key]) => renderTextResponses(label, rows.map(({ data }) => String(data.case?.[key] || '').trim()).filter(Boolean))).join('');
        }
        return mission.openQuestions.map((question, index) => renderTextResponses(question, rows.map(({ data }) => String(data.openAnswers?.[mission.id]?.[index] || '').trim()).filter(Boolean))).join('');
    }
    async function showClassResults() {
        if (!(await verificaDocente())) return;
        const input = prompt('Quale classe vuoi riepilogare? (es. 4sb)', teacherClass || localStorage.getItem('mo:lim-class') || '4sb'); if (input === null) return; teacherClass = input.trim().toLowerCase(); if (!teacherClass) return; localStorage.setItem('mo:lim-class', teacherClass);
        const panel = $('#classResultsPanel'); panel.hidden = false; panel.innerHTML = '<p>Caricamento dei risultati…</p>';
        try {
            const rows = await fetchClassRows(teacherClass); const mission = missions[state.current]; const overview = classOverview(rows);
            panel.innerHTML = `<div class="class-results-head"><div><p class="kicker">${escapeHtml(teacherClass.toUpperCase())}</p><h2>${escapeHtml(mission.title)}</h2></div><button class="class-results-close" type="button" data-close-class-results>Chiudi</button></div><div class="class-summary-grid"><div class="class-summary-card"><strong>${rows.length}</strong><span>studenti</span></div><div class="class-summary-card"><strong>${overview.progress}%</strong><span>avanzamento</span></div><div class="class-summary-card"><strong>${overview.accuracy}%</strong><span>risposte corrette</span></div></div>${rows.length ? renderClassQuestions(rows, mission) + renderClassOpenAnswers(rows, mission) : '<p>Nessun dato salvato per questa classe.</p>'}`;
            panel.querySelector('[data-close-class-results]')?.addEventListener('click', () => panel.hidden = true);
        } catch (error) { panel.innerHTML = `<p>Non è stato possibile leggere i dati: ${escapeHtml(error.message)}.</p>`; }
    }
    async function toggleTeacherMode() {
        const next = !teacherMode;
        if (next && !(await verificaDocente())) return;
        teacherMode = next; document.body.classList.toggle('teacher-mode', teacherMode); $('#teacherToggle').setAttribute('aria-pressed', String(teacherMode)); $('#classResultsButton').hidden = !teacherMode;
        if (teacherMode) { localStorage.setItem('mo:ripasso-teacher', '1'); teacherClass = (localStorage.getItem('mo:lim-class') || '').trim().toLowerCase(); } else { localStorage.removeItem('mo:ripasso-teacher'); $('#classResultsPanel').hidden = true; }
        renderMission();
    }

    $('#teacherToggle').addEventListener('click', toggleTeacherMode);
    $('#classResultsButton').addEventListener('click', showClassResults);
    $('#contrastToggle').addEventListener('click', () => { const active = document.body.classList.toggle('high-contrast'); $('#contrastToggle').setAttribute('aria-pressed', String(active)); });
    $('#printButton').addEventListener('click', () => window.print());
    $('#timerToggle').addEventListener('click', toggleTimer);
    $('#timerReset').addEventListener('click', () => resetTimer(missions[state.current].minutes));
    $('#resetButton').disabled = vistaCorrezione;
    $('#resetButton').addEventListener('click', () => { if (vistaCorrezione || !confirm('Vuoi cancellare tutte le risposte di questo ripasso?')) return; localStorage.removeItem(STORAGE_KEY); state = defaultState(); saveState(); renderMission(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    if (localStorage.getItem('mo:ripasso-teacher') === '1' && docenteSessionValid()) { teacherMode = true; teacherClass = (localStorage.getItem('mo:lim-class') || '').trim().toLowerCase(); document.body.classList.add('teacher-mode'); $('#teacherToggle').setAttribute('aria-pressed', 'true'); $('#classResultsButton').hidden = false; }
    renderNavigation();
    renderMission();
})();
