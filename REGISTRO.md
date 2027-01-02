# Registro dei lavori sul sito

Una riga per ogni sessione di lavoro, la più recente in alto. Si scrive **che cosa è cambiato per chi usa
il sito**, in una o due frasi, con chi l'ha fatto e il commit. Il dettaglio tecnico sta nella storia di git.

Formato: `- **AAAA-MM-GG** · chi · che cosa è cambiato. (commit)`

---

## Gennaio 2027

- **2027-01-02** · Claude · «I miei lavori»: avviso e pulsante «Consegna» per le attività completate (almeno l’85%) e ancora senza voto. Il voto si dà solo dopo la consegna. Funziona per tutte le attività senza cambiare le loro pagine; risposte e salvataggi invariati. Migrazione `20270102200000_consegna_miei_lavori.sql`. (commit di questa voce)
- **2027-01-02** · Claude · «I miei lavori», compiti per le vacanze: avviso accanto al compito del welfare per chi aveva già svolto mappa o lavoro di gruppo (campo facoltativo `avviso` in `assets/compiti-vacanze.json`). (commit di questa voce)
- **2027-01-02** · Claude · Compiti delle vacanze, correzioni piccole senza toccare caselle, indirizzi e lavori salvati. Dossier di Ada: «Rivedi il mio tentativo» legge davvero la risposta e dice che cosa c’è e che cosa manca. Gruppi: la micro-tappa 3.1 non si blocca più al secondo errore. Welfare, animazione, caso professionale e percorso a tappe: indizi sugli errori; note per il docente solo in modalità LIM; segretariato sociale con l’assistente sociale. (commit di questa voce)
- **2027-01-02** · Claude · «Il welfare: dai bisogni alle risposte»: mappa dei collegamenti e lavoro di gruppo si salvano online (prima restavano sul dispositivo) e la pagina è agganciata alla correzione del docente, con commenti, voto e peso 1 (C1). Il lavoro rimasto sul dispositivo si unisce alla prima riapertura; se non è certo di chi sia, la pagina lo chiede. `correzione-in-pagina.js` cerca la correzione anche con gli «alias». (commit di questa voce)
- **2027-01-02** · Claude · «Il welfare: dai bisogni alle risposte» si legge bene su telefono, tablet e portatile piccolo: la testata scorre via e resta l'indice su una riga, i pulsanti per scaricare stanno in fondo invece che sul testo, il lavoro di gruppo è a schede, in fondo a ogni parte c'è il pulsante per la successiva. Campi e risposte salvate invariati. Correzione chiesta dal titolare prima del 7 gennaio. (commit di questa voce)
- **2027-01-02** · Claude · In fondo a tutte le pagine per alunni e visitatori, compiti delle vacanze e verifiche compresi, c'è «Questa pagina ti è stata utile?»: parere anonimo su che cosa va bene e che cosa no, senza e-mail. Il docente legge i pareri nell'Area docente, in «Feedback sulle pagine». Risposte e salvataggi degli alunni invariati. (commit di questa voce)

## Dicembre 2026

- **2026-12-30** · Claude · Area alunni: il gioco di benvenuto compare una sola volta per codice alunno, anche cambiando dispositivo, e non compare a chi ha già iniziato un compito delle vacanze. (PR 60, commit 05c255a, run Aruba 52808540917)
- **2026-12-29** · Claude · Dashboard dell'Area docente: aggiunti 14 punti da correggere trovati nell'audit e non ancora risolti, quasi tutti nelle pagine dei compiti delle vacanze, da sistemare dopo il 7 gennaio. Nessuna pagina degli alunni cambia.
- **2026-12-29** · Claude · Seconda, quarta e quinta, correzioni dopo l'audit con i voti. Teorie non semplificate: aggiunti casi, esempi compilati e riscontri. Seconda: nel Test di Stroop tolti dalla vista punteggio su 1000 e attestato (il dato salvato resta), confronti dopo la riflessione, alternativa per chi distingue male i colori; tolto il PEI dal caso di Yara (UDA 2); controllo riga per riga nel percorso semplificato sull'IA. Quarta: tappe della riforma della disabilità con la fonte INPS, caso di Efisio e prova finale in UDA 5, rapporto compilato in UDA 8, due documenti a confronto in UDA 7, due confronti in UDA 9, ripasso in UDA 1. Quinta: relazione intera su Samir (UDA 7), riforma della disabilità nella UDA 8, a chi segnalare (UDA 6), passaggi del trattamento obbligatorio in elenco (UDA 10). Campi e risposte salvate invariati. Compiti delle vacanze non toccati. (PR 58, commit 7e3cd0a, Aruba 52611043167)
- **2026-12-29** · Claude · Prima e terza, correzioni dopo l'audit con i voti. Le teorie restano al loro livello, l'aiuto in più è nell'autoapprendimento. Prima: punteggio vero nel percorso con il tutor (155 più 60 facoltativi), confronti, caso di Bruna e regole dei giochi in UDA 10, sei fasi in un caso in UDA 6, piattaforma del tutoraggio riscritta per gli alunni. Terza: ripasso con risposte di lunghezza simile, indizi e 25 confronti; quiz del percorso sull'IA con indizi; ripresa delle coppie in «Chi mi aiuta?»; caso di Elvira e passaggio al servizio sociale professionale nella teoria della UDA 2; sigla al posto del nome. Campi e risposte salvate invariati. Compiti delle vacanze non toccati. (PR 57, commit `24bcec2`, Aruba 52589389271)
- **2026-12-29** · Claude · Quinta, UDA 13 «Dare voce alla cura»: nella teoria le mappe a passaggi si leggono di nuovo per intero sul computer, non più a colonnine strette. Testi invariati.
- **2026-12-29** · Claude · Presentazione LIM delle teorie: le schermate che citano uno studio o una legge mostrano la fonte in fondo, con la nota; toccandola si legge anche la voce della bibliografia. In quinta, UDA 9 «Area anziani», i due studi con persone filmate dicono dove sono stati fatti, su chi e con quale consenso.
- **2026-12-29** · Claude · Presentazione LIM delle teorie: si tocca un pezzo qualsiasi (frase, riga di tabella, riquadro, disegno, foto) e si apre grande al centro, con un cerchio di scintille; un altro tocco lo chiude. Testi invariati.
- **2026-12-29** · Claude · Pagine di teoria: nuovo tasto «Presentazione LIM» in alto. Apre la stessa pagina a schermo intero, una schermata alla volta, con testi, tabelle, schemi, immagini e video ingranditi per la lavagna; frecce, elenco degli argomenti e misura del testo regolabile. Testi e pagina normale non cambiano. (PR 52)
- **2026-12-29** · Claude · Fonti nel testo, regola del docente: nelle teorie ogni studio dice nel punto stesso chi, dove e quando. Si parte dalla revisione scientifica del 24-27 dicembre, senza rifarla. Corretti: persone filmate nell'assistenza (tre strutture, non una) in «utenza», studio Kruse 2026 ora pubblicato su rivista in «salute mentale». Stesso studio reso uguale in «Area anziani». Compiti delle vacanze non toccati. (PR 56, commit `df3973b`, Aruba 52538649050)
- **2026-12-29** · Claude · Prima, correzione sistematica dopo l'audit: apertura con tempo e prova su foglio con confronto nelle teorie delle UDA 2, 3, 6, 7 e 10; confronti nell'autoapprendimento sul progetto operativo; percorso sull'animazione con punti solo a tappa completa, indizi e secondo tentativo; percorso sull'operatore sociale con indizi, risposte mescolate, caso di Maria corretto e «Casa Serena» facoltativa; sigle al posto dei nomi e niente classifiche nel tutoraggio fra pari; consegne nelle schede Word «Il dilemma di Sofia» e sulla rete. Nomi dei campi e indirizzi invariati. (`b435ef2`, unione `404fb63`; Aruba run 52532967166)
- **2026-12-29** · Claude · Segretariato sociale e servizio sociale professionale, correzione indicata dal docente in tutte le pagine: al segretariato lavora l'assistente sociale (ascolto, informazione, orientamento); il livello successivo è il servizio sociale professionale (presa in carico e piano personalizzato). Teorie di seconda e quarta, «Tre domande per Amina», caso di Gavino, progetto d'intervento, welfare, glossario (nuova voce), Cluedo dei servizi 3SA e 3SB con i PDF. Compiti delle vacanze e verifiche non toccati. (`c0f91fb`, unione `404fb63`; Aruba run 52532967166)
- **2026-12-29** · Claude · Seconda, correzione sistematica dopo l'audit: apertura con tempo e ripasso e prova su foglio con confronto nelle teorie delle UDA 2, 3, 4, 12 e 14 e nella progettazione individualizzata. «Tre domande per Amina»: tempo ed esempi di confronto. Storie sui pregiudizi: un esempio e quattro domande, perché il rispetto non dipenda dalla bravura. Test di Stroop: ripetere la prova non blocca più la pagina, parola e colore uguali nel livello base per un confronto vero, niente giudizi sull'attenzione dell'alunno, casi riscritti sull'osservazione. Laboratori manipolativi: esempio svolto e richieste all'intelligenza artificiale che fanno domande invece di fare il compito. Dispensa PDF sul welfare in archivio: conteneva leggi sbagliate. Compiti delle vacanze non toccati. PR 49, commit `c1872d8`, run Aruba 52527855797 riuscito al secondo tentativo.
- **2026-12-29** · Claude · Terza, correzione sistematica dopo l'audit: apertura con tempo e ripasso (dalla UDA 2) e prova su foglio con confronto in tutte le 11 teorie. «Dai bisogni ai servizi»: confronto dopo ogni caso, indizi e nuovi tentativi nella versione intermedia, versione semplificata rifatta su chi fa che cosa e su integrativo o sostitutivo. Ripasso: la risposta giusta non è più quasi sempre la B, i salvataggi restano validi. Modulo sul progetto d'intervento: controllo finale al posto della barra ferma a 0%. Laboratorio autobiografico: si può inventare, non si valuta la verità dei fatti. Compiti delle vacanze non toccati. PR 48, commit 6c465d9, run Aruba 52526213003 riuscito.
- **2026-12-29** · Claude · Quarta, correzione sistematica dopo l'audit: apertura con tempo e ripasso in tutte le teorie, prova su foglio con confronto nelle UDA 1, 2, 4, 6, 7, 8, 9 e 10, le quattro domande del piano comuni alle UDA 6, 9 e 10, esempi di confronto nell'autoapprendimento della UDA 9. Percorso sull'intelligenza artificiale: i punti si prendono una volta sola per attività, definizione di IA debole allineata alla teoria. Compiti delle vacanze non toccati. PR 47, commit 0e0d713, run Aruba 52524985663 riuscito.
- **2026-12-29** · Claude · Quinta, correzione sistematica dopo l'audit: apertura, ripasso della UDA precedente e chiusura uguali in tutte le teorie; domande riequilibrate, riscontri ed esempi di confronto negli esercizi, percorso essenziale nella UDA 13, collegamenti fra le UDA verso la seconda prova. Compiti delle vacanze non toccati. (PR 46, Aruba `9cd8846`, run 52522571839)
- **2026-12-28** · Claude · Quinta UDA 13, nuovo autoapprendimento «La sala d'ascolto» in tre versioni: tre video interattivi nella pagina, poi codici, categoria e interpretazione su un racconto nuovo. Teoria e suoi video invariati. (dc2c5a2, run 52323709161)
- **2026-12-27** · Codex [GPT 2026-12-27 11:02] · Quinta UDA 13, sei mappe nella teoria e nella dispensa, più spazio tra i concetti e domande dirette in apertura. (9658760, run 52091250854)
- **2026-12-27** · Codex [GPT 2026-12-27 10:46] · Quinta, UDA 13. Revisione scientifica e didattica delle tre lezioni, corretti i dati sulle scale e sulla saturazione, allineata la dispensa di 23 pagine. Video e attività invariati. (fd39071, run 52089921485)
- **2026-12-27** · Codex · Quinta, UDA 13. La prima lezione ora si apre con la distinzione tra ricerca quantitativa e qualitativa, un esempio di centro diurno e una tabella di confronto. Video, PDF e autoapprendimento invariati. (b03474f, run 52086431440)
- **2026-12-27** · Codex · Quinta, UDA 13 «Dare voce alla cura». Pubblicate le tre lezioni sulle ricerche di Salvini con tre video per lo studio e dispensa PDF di 19 pagine. Autoapprendimento invariato. (73953fc, run 52084437871)
- **2026-12-27** · Claude · Dashboard del sito: per ogni autoapprendimento ora si vede se manca la versione intermedia o semplificata, con l’istruzione pronta da copiare. Le istruzioni rimandano alla mappa dei progetti del docente. Per gli alunni non cambia niente (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 12 «Invecchiamento attivo»: nuovo autoapprendimento «La mappa del paese», in versione completa, intermedia e semplificata. L’alunno ascolta persone inventate, organizza un’attività, vede sulla mappa chi resta fuori e scrive il progetto di rete. Due voci nuove nel glossario; la teoria non cambia (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 8 «Il caso professionale»: in cima alla pagina degli esercizi c’è un video interattivo, «Il fascicolo di Renato». I documenti arrivano uno alla volta e l’alunno conferma o cambia la sua ipotesi. Domande, consegne e risposte già salvate non cambiano; le domande del video non si salvano (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 11 «Salute e autonomia degli anziani» completa, nella forma scelta dal docente. La teoria è riscritta in modo più chiaro, con dati controllati, e ha due video per studiare. Nuovo autoapprendimento «L’inchiesta: un titolo da verificare»: nove tappe con tre video interattivi, telefonate da scegliere, un errore da correggere e una relazione, agganciato a salvataggio, correzione e pesi; i video sono diversi da quelli della teoria. Quattro parole nuove nel glossario. Nella teoria della UDA 12 corretti alcuni dati. Compiti delle vacanze e risposte già salvate non cambiano (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 10: nei video il narratore ha ora la voce maschile scelta dal docente; immagini, sottotitoli e soste seguono i tempi nuovi. Testi, domande, voci dei personaggi e risposte già salvate non cambiano (commit di questa voce).
- **2026-12-26** · Claude · Autoapprendimento: gli esercizi con tessere e schede di sette pagine salvano le frasi scelte dall’alunno, non più sigle, così chi corregge le legge subito; i lavori già salvati restano validi (commit di questa voce).
- **2026-12-26** · Claude · Assistente del Prof.: ora parla sempre della pagina aperta. Prima non conosceva le pagine uscite dopo il 16 dicembre e al loro posto spiegava materiali di altre UDA. Adesso si aggiorna da solo a ogni pubblicazione, legge le pagine nuove dal sito e, se non riesce, lo dice. Risposte più complete e, cambiando pagina, il riquadro scrive «Ora sei in…». Recuperate 17 parole del glossario (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 10: l’elenco delle correzioni ora spiega i codici dei quattro esercizi con tessere e schede, così il correttore notturno potrà leggerli quando sarà aggiornato sul Mac. Per gli alunni non cambia niente (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 10: i video ora sono interattivi. Si fermano e la domanda compare sull’immagine, anche a schermo intero: si sceglie, si toccano le parole, si smista, si stima un dato; al banco la risposta scelta cambia il dialogo con Rosaria. Nella teoria le domande si possono spegnere per la LIM. Risposte già salvate e campi non cambiano (commit di questa voce).
- **2026-12-26** · Claude · Quinta, UDA 10 «Parole che curano» completa, con revisione delegata dal docente. La teoria è riscritta con le fonti del Ministero e del corso dell’Istituto Superiore di Sanità (stigma, recovery, progetto individualizzato, Budget di Salute, garanzie nel trattamento obbligatorio) e ha quattro video. Nuovo autoapprendimento «Il caso di Michele», in dieci tappe con video, agganciato a salvataggio, correzione e pesi. Cinque voci nuove nel glossario (commit di questa voce).
- **2026-12-25** · Claude · Area docente, nuova «Dashboard del sito»: indice di tutte le UDA e delle pagine, che cosa manca in ognuna, punti da correggere e, con un clic, l’istruzione completa da copiare per l’assistente. Lo stato si ricalcola a ogni pubblicazione e i dati escono solo con la sessione docente aperta (commit di questa voce).
- **2026-12-25** · Claude · Cinque nuove pagine di autoapprendimento approvate dal docente: «Il progetto operativo» (prima, UDA 6), «Il sistema sociosanitario» (seconda, UDA 3), «Adolescenti» (terza, UDA 10), «Fare con, non al posto di» (quarta, UDA 9), «La ricerca qualitativa» (quinta, UDA 13), agganciate a salvataggio, correzione e pesi. Corretto l’elenco dei materiali: 27 teorie del triennio, pubblicate il 24 dicembre ma rimaste nella sezione del biennio, ora compaiono nelle pagine di terza, quarta e quinta; aggiunte all’indice 17 UDA che mancavano. Le pagine assegnate per le vacanze non cambiano (0f22a9e, run 51753275895).
- **2026-12-24** · Claude · Triennio completato: quindici nuove pagine di teoria approvate dal docente, con note numerate e bibliografia. Terza: UDA 1, 4, 7, 8, 9 e 11. Quarta: UDA 1, 4, 8, 9 e 10. Quinta: UDA 1, 7, 8 e 9. In «Dai bisogni ai servizi» (terza, UDA 2) e «Animazione» (quarta, UDA 3) aggiunte solo note e bibliografia: il testo del docente è identico. In 22 pagine già pubblicate rese più precise le traduzioni dei titoli in bibliografia. Esercizi e risposte già salvate non cambiano (d4372d6, run 51677344662).
- **2026-12-24** · Claude · Triennio, dodici nuove pagine di teoria approvate dal docente, con note numerate e bibliografia. Terza: équipe (UDA 3), dipendenze e SerD (UDA 5), seconda infanzia (UDA 6), adolescenti e tutela (UDA 10). Quarta: accesso ai servizi (UDA 2), progetto di vita (UDA 6), cartella sociale (UDA 7). Quinta: ambiente di vita (UDA 6), salute mentale (UDA 10), salute e autonomia degli anziani (UDA 11), invecchiare in Sardegna (UDA 12), ricerca qualitativa (UDA 13). In «Riconfigurare la disabilità» (quarta, UDA 5) il testo del docente resta invariato: aggiunti due paragrafi, alcune frasi, note e bibliografia. Esercizi e risposte già salvate non cambiano (8fac1af, run 51666565880).
- **2026-12-24** · Claude · Seconda, quattro nuove pagine di teoria approvate dal docente: «Si può dire morte» (UDA 12), «Fiaba e racconto» (UDA 14), «Il sistema sociosanitario» (UDA 3) e «Intelligenza artificiale» (UDA 4). Per la UDA 14 c’è anche il laboratorio «Officina delle storie», di 8 ore, con quattro schede da stampare. Rivista la teoria sul welfare (UDA 2): errori corretti, storia del welfare, note e bibliografia; indirizzo e collegamenti della pagina non cambiano (66c933c, run 51640193984).
- **2026-12-24** · Claude · Prima, nuova pagina di teoria «Il progetto operativo» (UDA 6): dal bisogno al manufatto, sviluppo psicomotorio, obiettivi, fasi e tempi, aiuto, verifica e scheda completa, con 10 note e bibliografia. I materiali già presenti restano (8d0069b, run 51632261322).
- **2026-12-24** · Claude · Prima, nuova pagina di teoria «Il lavoro di rete e le life skills» (UDA 3): legami e salute, rete formale e informale, mappa a cerchi, sociogramma, analisi delle reti sociali e life skills, con 21 note e bibliografia. Il percorso a tappe della UDA 2 non cambia (dddcf2b, run 51628830409).
- **2026-12-24** · Claude · Tolti i rimandi al libro di testo da «Fascicolo sulle disabilità», «Fase preliminare del progetto d’intervento», «Laboratori manipolativi» e «Animazione»: si rimanda ai materiali delle lezioni. In «L’operatore sociale tra pari» la famiglia non è più definita solo come genitori e figli. Esercizi e risposte già salvate non cambiano. (5d936ef, run 51623945888)
- **2026-12-24** · Claude · Prima, nuova pagina di teoria «L’utenza e i cicli di vita» (UDA 7), con note numerate che portano alle fonti; sostituisce nell’elenco la dispensa Word su famiglia, infanzia e adolescenza, che resta conservata. Nelle cinque pagine riviste delle UDA 2 e 5 le fonti sono agganciate al testo con poche note e quelle senza richiamo sono tolte. Domande e risposte già salvate non cambiano. (dd6fafa, run 51622129534)
- **2026-12-24** · Claude · Prima, revisione scientifica dei testi approvata dal docente: corretti «Bisogni umani e relazione d’aiuto», percorso, ripasso e «tra pari» sull’operatore sociale, e quattro voci del glossario. Nel ripasso ci sono due testi nuovi, la sussidiarietà e chi segue la persona malata. In fondo alle cinque pagine ci sono bibliografia, leggi, sitografia e, per le fonti in inglese, traduzione e testo originale. Domande e risposte già salvate non cambiano. (894aa37, run 51615948916)
- **2026-12-24** · Claude · Le tre verifiche sommative e quella sull’intelligenza artificiale non mostrano più password e domande nel codice della pagina: il docente le apre e le chiude dall’Area docente, con una password nuova. (865484f, run 51578899972)
- **2026-12-24** · Claude · Dopo 10 password docente sbagliate in 15 minuti l’accesso si blocca davvero, solo per la connessione da cui arrivano. Le statistiche del test di Stroop si aprono con l’accesso docente e non più con una password scritta nella pagina. (f640a62, run 51575758953)
- **2026-12-24** · Claude · Correzione verifiche e compiti e Valutazione artefatti si aprono dall’Area docente, non più da home e menu; gli strumenti del docente sono in tre gruppi. Nei Programmi le istruzioni sono chiuse e filtri e UDA vengono prima. (7e76795, run 51572500046)
- **2026-12-24** · Claude · Sezione Laboratorio riordinata: si sceglie prima la classe (prima e seconda sotto «Biennio», poi terza, quarta e quinta), poi l’UDA e infine l’attività. Aggiunti il laboratorio sull’area anziani in quinta e «Servizi in giallo» in terza. (8fff077, run 51552903551)
- **2026-12-24** · Claude · Pagine Biennio, Terzo, Quarto e Quinto anno divise per UDA: l'indice mostra una card per ogni UDA (più Verifiche e Altri materiali) e ogni UDA ha la sua sotto-pagina (`?uda=…`) con le sole attività, il ritorno all'indice e i link a UDA precedente e successiva. I vecchi link alle ancore (`#arg-…`, `#verifiche`, `#area-anziani`) aprono la sotto-pagina giusta. File: materiali.js, style.css.
- **2026-12-23** · Claude · Con il controllo dei codici acceso, un alunno che non ha mai salvato nulla entra da solo se scrive un codice corretto (cognome e iniziale) in una delle classi del docente e trova subito la card dei compiti; viene rifiutato solo un codice che somiglia a quello di un compagno già in elenco. Database: migrazione 20261223170000_codici_nuovi_automatici.
- **2026-12-23** · Claude · In «I miei lavori» la card «Compiti per le vacanze natalizie» (scadenza 7 gennaio) con i compiti decisi dal docente per 2SB, 3SA, 3SB, 4SB e 5SA, lo stato di ogni compito e il gioco di benvenuto con la parola segreta dell’anno. In tutto il sito si entra e si salva solo con classe e codice ufficiali: con un codice diverso l’alunno vede l’errore; il docente aggiunge un alunno nuovo da Accessi alunni. Unite le grafie doppie di sette alunni e i lavori doppi sulla stessa pagina (copia di sicurezza nel database). Database: migrazione 20261223150000_solo_codici_ufficiali.
- **2026-12-23** · Claude · Collegate a «I miei lavori» dieci pagine assegnate per le vacanze (gruppo e auto mutuo aiuto, welfare semplificato, bisogni e relazione d’aiuto, équipe, tre pagine sulla disabilità, laboratorio di animazione, caso professionale, «Il welfare: dai bisogni alle risposte»): aperte dall’area si caricano già riconosciute, i salvataggi restano dove sono. Solo database (migrazione 20261223090000_compiti_vacanze_pagine, applicata il 23/12); la card «Compiti per le vacanze natalizie» è pronta sul ramo claude/compiti-vacanze e non è ancora pubblicata.
- **2026-12-19** · Claude · Gli alunni possono commentare o chiedere una spiegazione sotto ogni correzione: risponde subito il correttore automatico (spiega e incoraggia, non cambia il voto), il docente riceve una notifica sul Mac e legge e risponde da «Domande degli alunni» nell'Area docente o nella pagina di correzione. Database: migrazione 20261219090000_correzioni_dialogo. (6fb03ad, run 50466464140)
- **2026-12-18** · Claude · Monitoraggio dei pesi (nel progetto, non online): a ogni giro di correzioni chi rivede osserva i sei criteri sul lavoro reale degli alunni; le differenze che si ripetono diventano proposte di nuovo peso per il docente, che si applicano al catalogo solo se le accetta. (223403c, rilascio 2d51c73, run 50305808605)
- **2026-12-18** · Claude · Controllate tutte le 101 pagine pubblicate a 375 e 1366 px. Corretti: le due griglie sui pregiudizi per la LIM (sul telefono le storie vanno una sotto l'altra e le griglie scorrono di lato), il campo per caricare la mappa in «Gruppi di lavoro», e i controlli troppo piccoli da toccare (finestra di accesso alunni, «Home» e «Torna alla Home», link «indietro» e di fondo pagina, «Nel programma» e titoli delle schede nelle pagine delle classi, link precedente/successivo). Le misure stanno nel nuovo assets/tocco.css, aggiunto a ogni pagina dal pacchetto Aruba. Restano piccoli solo un link in una verifica e due nelle versioni conservate. (74b4897, run 50298173270)
- **2026-12-18** · Claude · Valutazione ponderata: avviso «Questa attività viene valutata» su 37 compiti con peso 1–3 e competenza; voto in decimi dei compiti in correzione; registro online dei voti di laboratorio in «Valutazione artefatti»; «Registro valutazioni» in Area docente con media per competenza, livello e voto proposto da confermare. Database: migrazione 20261218150000_valutazione_ponderata. (b69fcf7, run 50290780863)
- **2026-12-18** · Claude · Grassetti su parole chiave, dati dei casi e regole anche in altre sette pagine lunghe: esercitazione intermedia del terzo anno sui servizi, guida docente e guida del conduttore del Cluedo dei servizi, piattaforma del peer tutoring, storie e griglie sui pregiudizi (anche le due versioni per la LIM). Testi e salvataggi invariati. (497adcb, run 50285203938)
- **2026-12-18** · Claude · Sito più comodo su telefono e schermi piccoli, e Assistente del Prof. più facile da usare. Sul telefono la chat si apre a tutto schermo e resta sopra la tastiera; da chiusa è un tondo che non copre il testo. Le risposte mostrano grassetti ed elenchi; c'è l'indicatore «sta scrivendo», il pulsante «Riprova» quando il servizio non risponde, le domande suggerite si mandano con un tocco, Invio manda e Maiuscole+Invio va a capo, ↺ apre una nuova conversazione. Nel sito: link «Torna all'inizio», barra in alto e «UDA scelte dal Dipartimento» alti almeno 44px, tabelle di welfare-activity che scorrono di lato invece di allargare la pagina, spazio in fondo per il pulsante dell'assistente. Logica, accesso e chiamate al servizio invariati. (fbe89bc, run 50285203938)
- **2026-12-18** · Claude · «Il gruppo e l’auto mutuo aiuto»: avviso in testa sulla valutazione (media ponderata per la competenza C2 e la valutazione finale; attività di livello intermedio, peso 2 su 3) e voto in decimi delle micro-tappe sul primo tentativo, che arriva al docente con la correzione. Il riquadro «Obiettivi di apprendimento» torna sotto la barra: era finito dentro la micro-tappa 1.1. (189cf91, run 50283127617)
- **2026-12-18** · Claude · «Il gruppo e l’auto mutuo aiuto»: nella correzione del docente le risposte delle micro-tappe si leggono per esteso (domanda e testo della risposta scelta, non più a/b/c) e ogni tappa mostra il punteggio. (6434b91, run 50243803001)
- **2026-12-18** · Claude · «Il gruppo e l’auto mutuo aiuto» (biennio) più interattiva: dieci micro-tappe di verifica dopo i concetti (scelta multipla, classificazioni, abbinamenti, vero/falso), simulazione «Sei il facilitatore», missione sul campo, carte di ripasso, sfida finale in decimi e pagella delle tappe. Campi e salvataggi di prima invariati; i nuovi hanno prefisso `gls_`. (a29275b, run 50243221650)
- **2026-12-18** · Claude · Nuova UDA 11 del terzo anno, «Il laboratorio manipolativo: modellare in DAS» (competenza 8, con prova esperta): le statuette del presepe ora compaiono anche in Terzo anno, con gli obiettivi.
- **2026-12-18** · Claude · In 50 pagine di attività c’è il riquadro «Obiettivi di apprendimento» con competenza, abilità e conoscenze della UDA, preso dai programmi. Collegati alla loro UDA i materiali che mancavano: peer tutoring e schede sui pregiudizi ora compaiono anche nella pagina del biennio; teoria e open day del collage (2ª, UDA 6) e dossier di Ada (5ª, UDA 9) hanno la riga «Nel programma». (754756f, run 50224021153)
- **2026-12-18** · Claude · Più leggibili le pagine di teoria e le esercitazioni (biennio, terzo, quarto, quinto, laboratori, peer tutoring): parole chiave, concetti da ricordare, dati dei casi e titoli delle domande sono in grassetto. Testi, domande e salvataggi restano gli stessi; verifiche escluse. (94ed8ff, run 50222169815)
- **2026-12-18** · Claude · In «Correzione verifiche e compiti» e nel pannello di correzione un’etichetta dice chi ha scritto la correzione (Qwen da rivedere, Claude, GPT o docente); i salvataggi del docente si firmano da soli. In «I miei lavori» gli alunni leggono un avviso sull’uso dell’IA nei riscontri. (1afd9cd)
- **2026-12-16** · Claude · Assistente del Prof. collaudato con 25 domande: ora riconosce l’UDA dalla pagina della classe, usa il glossario, risponde «chi sei», rifiuta le soluzioni delle verifiche e a chi dice di stare male indica un adulto, il 112 e il 19696. Nel Dossier di Ada corretto «apri l’Assistente del Prof.». Le regole nuove valgono quando il servizio sul Mac viene aggiornato. (1120674, run 49786754946)
- **2026-12-16** · Claude · Una risposta dell’assistente resta pronta 60 secondi invece di 20: con una connessione lenta andava persa. (5d1e936, run 49788381917)
- **2026-12-16** · Claude · Il codice di prova del docente (`picconis`) entra in «I miei lavori» di ogni classe dell’anno, anche dove non ha ancora salvato nulla, e apre i lavori come gli alunni.

- **2026-12-16** · Claude · Il Tutor del Prof. si chiama ora «Assistente del Prof.»: pulsante, pannello, accesso («Accedi solo all’assistente») e presentazione del modello. Commit `46199d0`, [rilascio Aruba](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49781594724).

- **2026-12-16** · Claude · Il Tutor del Prof. si vede in tutte le pagine, anche sopra la richiesta di classe e codice; tornano a funzionare cinque pagine (percorsi sull’IA, iter legislativo della disabilità, équipe multiprofessionale completa, attività sul welfare) che avevano lo script bloccato. Commit `c6c2150` (pubblicato con `a4343be`), [rilascio Aruba](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49779597307).

- **2026-12-16** · Claude · Il pulsante del Tutor del Prof. compare su tutte le pagine, home compresa: chi non è ancora entrato trova l’invito ad accedere con classe e codice, gli alunni dentro scrivono come prima. Commit `fb5330c`, [rilascio Aruba](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49737487634).

- **2026-12-16** · Claude · Dalla home sparisce anche il riquadro «Come installare l'app» che compariva dopo pochi secondi sui telefoni. Commit `a23db04`, [rilascio Aruba](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49736860868).

- **2026-12-16** · Claude · Il Tutor del Prof. spiega la pagina aperta partendo dalla sezione che l’alunno sta guardando, indica i passi e dove consegnare, orienta fra classi, UDA e materiali e cita anche dispense PDF, Word e video con il punto preciso. Regole e identità del Tutor valgono con qualsiasi modello; le funzioni nuove partono quando si aggiorna il servizio sul Mac. Commit `d46e839`, [rilascio Aruba](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49733360047).

- **2026-12-15** · Codex · Nelle pagine degli alunni il Tutor del Prof. aiuta a trovare e capire i materiali. Anche gli alunni al primo accesso possono entrare nel solo tutor. Dalla home è stato tolto il pulsante «Installa App».

- **2026-12-14** · Codex · La versione LIM dell’UDA 9 si chiama «Presentazione docente» in Quinta, nell’Area docente, nel laboratorio, all’accesso e sulla prima slide. Commit `97531e9`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49227320323).

- **2026-12-14** · Codex · La Guida alla LIM dell’UDA 9 si apre con la password dell’Area docente e ha il pulsante «Esci». Gli alunni continuano ad aprire la scheda da «I miei lavori». Commit `032e115`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49222766221).

- **2026-12-14** · Claude · In Quinta, in testa all’UDA 9 c’è un video introduttivo in 3D di circa tre minuti e mezzo, con voce e sottotitoli attivabili: spiega i contenuti, i tre passi (scheda studente, laboratorio sul caso di Ada, dossier) e come si valuta. Commit `bb36037`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49217117953).

- **2026-12-14** · Codex · Nell’Area docente il quadro UDA 9 mostra le risposte per slide, i quaderni e i soli totali per la LIM. Il quadro e il registro dell’operatore sociale controllano i salvataggi ogni 15 secondi. Commit `06808ed`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49214173894).

- **2026-12-14** · Codex · Nella scheda studente dell’UDA 9 si possono salvare appunti liberi e guidati e svolgere otto esercizi brevi. La Guida docente alla LIM segnala le stesse attività con tempi e consegne. Commit `6dd3056`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49212615706).

- **2026-12-14** · Codex · In Quinta, l’UDA 9 raccoglie in un’unica sezione tre box numerati per la lezione, il laboratorio e il dossier di Ada, con una versione leggibile su telefono. Commit `782f904`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49210607770).

- **2026-12-13** · Codex · L’UDA 9 presenta il percorso, il passaggio di consegne e il caso su schemi leggibili. Ogni risposta del dossier ha una domanda di autocontrollo e un link al criterio della rubrica. Commit `d9d7f19`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49169844263).

- **2026-12-13** · Codex · In Quinta e in «I miei lavori», l’UDA 9 collega in ordine la lezione sull’anzianità, il laboratorio e il dossier di Ada. Il laboratorio e il dossier spiegano quando simulare il caso, usare la rubrica e consegnare. Commit `da29ead`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49168507576).

- **2026-12-13** · Codex · Nella chat del dossier di Ada, ogni alunno può inviare cinque messaggi complessivi, anche passando da una sezione all’altra. Il tutor risponde con spiegazioni, esempi e domande guida senza usare credito OpenAI. Commit `c55b215`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49166520179).

- **2026-12-13** · Codex · Nelle cinque sezioni del dossier di Ada, il tutor spiega la consegna, mostra un esempio diverso e offre fino a cinque riscontri guidati per studente. Commit `8ecd6fe`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49164358397).

- **2026-12-13** · Codex · Nella correzione del dossier di Ada, il docente può generare una proposta con OpenAI, modificarla e pubblicarla quando ha finito il controllo. Commit `eec44f1`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49161179278).

- **2026-12-13** · Codex · In Quinta si aprono direttamente le attività dell’UDA 9. Il dossier di Ada si compila e consegna sul sito, con correzione a rubrica da confermare nell’Area docente. Commit `da02127`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49159018710).

- **2026-12-13** · Codex · La lezione «Anzianità, società e welfare» chiarisce gli esempi, i concetti e le istruzioni nella versione LIM e nella scheda studente. Commit `a396d53`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49157850889).

- **2026-12-13** · Codex · Il laboratorio FSL dell’UDA 9 si può svolgere interamente a scuola con il caso simulato di Ada. Il dossier Word e la rubrica valgono per entrambe le modalità. Commit `2a147f5`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49104023138).

- **2026-12-13** · Codex · L’UDA 9 di quinta collega la lezione sull’anzianità, la scheda studente con gli esercizi e il laboratorio FSL con dossier compilabile e criteri di valutazione. Commit `d3ce8b3`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49092590820).

- **2026-12-12** · Codex · In quinta «Anzianità, società e welfare» presenta la teoria con nuove illustrazioni, tre pause e un laboratorio finale. Gli alunni lavorano nelle stesse slide da «I miei lavori» e il docente ritrova le risposte nell’area riservata. Commit `b97ec64`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49004213273).

- **2026-12-12** · Codex · L’Area docente apre il programma di Metodologie Operative e il cronoprogramma unico di tutte le classi, da settembre a giugno, con le UDA di materia e del Dipartimento. Commit `3be2fb7`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/49000393396).

- **2026-12-12** · Codex · Le dieci UDA del Dipartimento compaiono nel Programma SSAS accanto alle UDA della materia. Ogni scheda mostra il periodo, con il calendario dipartimentale per le unità interdisciplinari. Commit `167bca0`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/48992676054).

- **2026-12-12** · Codex · Dal Programma dell’anno si aprono le UDA scelte dal Dipartimento per ogni classe. La quinta ha anche il collegamento alle simulazioni e Programmi SSAS rimanda al quadro completo. Commit `2cc2fd9`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/48991198302).

- **2026-12-12** · Codex · In Programmi SSAS la quinta ritrova la FSL in struttura, l’UDA d’asse sulla salute mentale, le due simulazioni della seconda prova e «Dare voce alla cura». Dalla pagina di quinta si apre anche la programmazione condivisa dell’anno. Commit `f736904`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/48989249916).

- **2026-12-09** · Claude · Nelle quinte «La strada delle competenze» compare anche in «Attività della classe», con il riepilogo di gruppi e rami e il pulsante per il dettaglio. Commit `22a15b4`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/48263321433).

- **2026-12-09** · Claude · In Area docente, per le quinte, la vista «Strada delle competenze» mostra le sei schede di gruppo (bozza e versione sulla montagna) e i rami personali con il codice di chi li ha scritti, più chi non ha ancora un ramo. Sulla pagina gli alunni leggono che il docente vede chi scrive. Commit `bef20e1`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/48259023298).

- **2026-12-05** · Claude · Nuova veste grafica, la stessa del video promozionale: testata e piede scuri con la raggiera blu e prugna, carattere Inter, pulsanti a pillola rosa, l'apertura della home e le quattro classi come le schermate del video. Commit `76faec4`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/47550271124).

- **2026-12-04** · Claude · Biennio e terzo non mostrano più il fine anno 2025-26, come già il quarto: torna a giugno con le classi nuove. Nel menu la programmazione del collega diventa «Programmazione condivisa»; le pagine dell'anno di prova non sono più online. Commit `64a9fad`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/47431302676).

- **2026-12-04** · Claude · Riordino della navigazione: «I miei lavori» è nel menu, gli strumenti del docente (correzione, valutazione artefatti) stanno tutti in Docente e ogni pagina anno mostra anche le attività delle sue UDA che prima si trovavano solo in Laboratorio, IA o Compresenza (IA in 2ª, 3ª e 4ª, collage e Stroop nel biennio, laboratorio autobiografico in 3ª, animazione ed équipe in 4ª). Sistemati i link rotti della lezione sui bisogni e il ritorno dalla guida al presepe; i vecchi testi delle verifiche non sono più online. Commit `bd8296c`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/47431302676).

- **2026-12-04** · GPT · In «Laboratori espressivi e autobiografici» le classi terze trovano una scheda per aprire direttamente la guida «Statuette del presepe in DAS». Commit `6dc2218`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/47296028584). [GPT 2026-12-04 09:12]

- **2026-12-03** · GPT · La guida della 2ª SB riassume come preparare lo stand e cosa dire ai visitatori, con gli obiettivi del collage sul cartellone e nella presentazione. Commit `3a55ab6`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/47213068556). [GPT 2026-12-03 18:16]

- **2026-12-03** · GPT · La guida Open Day della 2ª SB riprende la grafica della quinta e mostra un esempio illustrato del tavolo del collage. (commit di questa voce) [GPT 2026-12-03 17:45]

- **2026-12-03** · GPT · In Laboratorio la 2ª SB trova la guida per allestire il tavolo del collage autobiografico e presentare i lavori della classe all’Open Day. (commit di questa voce) [GPT 2026-12-03 17:31]

- **2026-12-02** · GPT · La guida alle statuette in DAS include il lavoro di allestimento, lo scritto per i visitatori e un richiamo a Francesco d’Assisi e al presepe di Greccio. Commit `3a20f17`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46910265540). [GPT 2026-12-02 16:04]

- **2026-12-02** · GPT · La guida alle statuette in DAS cita Khalil Gibran e aggiunge tempi di modellazione e asciugatura e indicazioni pratiche in ogni passaggio. Commit `7bb76cc`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46889123975). [GPT 2026-12-02 14:12]

- **2026-12-02** · GPT · In «Laboratori manipolativi», 3ª SA e 3ª SB possono aprire la guida illustrata per modellare le statuette del presepe in DAS. Commit `a577b62`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46856694253). [GPT 2026-12-02 10:57]

- **2026-12-02** · GPT · Nella «Strada delle competenze» la classe vede le tappe sulla stessa montagna e ciascuno può condividere il proprio ramo. Le spunte sono visibili prima dell’accesso. Commit `8460f6e`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46855904094). [GPT 2026-12-02 10:53]

- **2026-12-02** · GPT · Per la 5SA lo stato dei compiti di Welfare e Bisogni considera le parti assegnate alla classe. Gli elaborati completati compaiono con lo stesso stato nell’Area docente e in «I miei lavori». Commit `91d1a69`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46808329160). [GPT 2026-12-02 05:12]

- **2026-12-01** · GPT · Lo stato dei Servizi sociosanitari riconosce i quiz salvati anche nelle versioni precedenti. Nel collage lo stato online si riferisce ai quattro campi della preparazione a casa. Commit `807537b`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46759555921). [GPT 2026-12-01 22:21]

- **2026-12-01** · GPT · «La strada delle competenze» diventa un cartellone di classe con sei incarichi. Ogni gruppo apre una scheda breve, fa emergere il suo tratto scegliendo conoscenze e competenze e può salvare e riprendere il lavoro. Commit `c4cb6e7`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46711464377). [GPT 2026-12-01 19:11]

- **2026-12-01** · GPT · In Laboratorio la quinta trova «La strada delle competenze», il cartellone digitale dei cinque anni con testi da riportare sul rotolo, spunti autobiografici e consegna per gli Open Day. (commit di questa voce) [GPT 2026-12-01 16:19]

- **2026-12-01** · GPT · Le attività con criteri di completamento configurati entrano in «Da correggere» quando l’alunno ha svolto almeno l’85% delle risposte richieste. «I miei lavori» mostra lo stesso stato e le due aree si aggiornano automaticamente. (commit di questa voce) [GPT 2026-12-01 13:01]

## Novembre 2026

- **2026-11-30** · GPT · In «I miei lavori» le schede del curricolo si affiancano alle competenze delle singole attività, con le abilità da esercitare. In Area docente → Classe → Avvisi si possono leggere, pubblicare e aggiornare i promemoria degli alunni. (commit di questa voce) [GPT 2026-11-30 14:26]

- **2026-11-30** · GPT · In «I miei lavori», il pulsante rosso «Avviso» accanto al titolo apre il promemoria individuale del docente. (commit di questa voce) [GPT 2026-11-30 08:01]

- **2026-11-28** · GPT · Nell’Area docente ogni attività apre una griglia con i voti pubblicati e i livelli di competenza. «Entra nel dettaglio» apre l’elenco degli alunni e le correzioni, collaudati online con dati di prova. Commit `92b3195`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/46119286234). [GPT 2026-11-28 08:05]

- **2026-11-27** · GPT · «Apri la correzione» mostra le scelte effettive degli alunni, con l’esito dei quiz e i commenti accanto agli esercizi. Verificato il ripristino anche per i salvataggi precedenti e per chi riapre il lavoro come alunno. (commit di questa voce) [GPT 2026-11-27 10:02]

- **2026-11-26** · GPT · La guida autonoma «Riconfigurare la disabilità» integra i contenuti della dispensa e aggiunge il glossario. Il riscontro arriva dopo il tentativo e il docente può rivedere anche gli abbinamenti svolti. Commit `1e91289`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45766358667). [GPT 2026-11-26 07:11]
- **2026-11-26** · Claude · Area docente: le pagine delle classi (annotazioni personali) non compaiono più fra le attività; dalla pagina del quarto anno tolta la sezione di fine anno della 4SA 2025-26. Commit `6e31f69`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45764069693).
- **2026-11-25** · Claude · «Riconfigurare la disabilità · autoapprendimento» (4ª) salva le risposte sul sito con classe e codice e si corregge nella pagina; le risposte già scritte nel browser partono alla prima apertura. Corrette e rese visibili le attività di 3SB, 3SA e 2SB. Commit `82fedfb`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45680343595).
- **2026-11-24** · Claude · Correzione nella pagina: le risposte già corrette non si modificano più (quelle senza risposta restano scrivibili) e la correzione si vede anche entrando con classe e codice. «Il caso professionale» distingue fatti e interpretazioni della vicina; nel glossario la voce «Fatto, interpretazione e giudizio». Corrette e rese visibili le correzioni dei compiti di 5SA e 4SB. Commit `0f983bc`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45346716451).

- **2026-11-23** · Claude · Agganciate alla correzione nella pagina anche le altre 18 attività con risposte (laboratori, peer tutoring, percorsi sull’IA, esercitazioni intermedie e semplificate, fascicolo sulle disabilità, test di Stroop…): ora sono 33 e da tutte l’Area docente apre «Correggi». Commit `617d198`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45227803853). [CLAUDE 2026-11-23]

- **2026-11-23** · Claude · Regola per i materiali nuovi: pagina teorica + pagina di autoapprendimento, e ogni pagina con risposte nasce già agganciata alla correzione e all’Area docente; un controllo blocca la pubblicazione delle pagine nuove non agganciate. Le correzioni restano visibili all’alunno anche se scritte da altre vie. (commit di questa voce)

- **2026-11-23** · Claude · Le correzioni di verifiche e compiti sono sempre visibili all’alunno: tolto «Mostra all’alunno», ogni correzione salvata gli arriva subito; rese visibili anche le 62 già salvate e rimaste riservate. Commit `5d5fd6e`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45215358239). [CLAUDE 2026-11-23]

- **2026-11-23** · Claude · Verifiche e compiti si correggono nella pagina dell’attività: «Apri la correzione» mostra al docente la pagina dell’alunno con le sue risposte e, sotto ognuna, il commento modificabile che si salva da solo (dopo «Mostra all’alunno» arriva subito all’alunno); l’alunno, da «I miei lavori» → «Vedi la correzione», ritrova i commenti sotto le sue risposte. Commit `0bde78b`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45210717857). [CLAUDE 2026-11-23]

- **2026-11-23** · Claude · Nell’Area docente, dentro ogni classe, accanto a ogni lavoro compare lo stato della correzione («da correggere», «corretta · riservata», «visibile all’alunno») con il bottone che apre direttamente quell’elaborato; nella pagina di correzione «Come la vede l’alunno» mostra l’anteprima, e l’alunno vede la sua risposta sopra ogni commento. Commit `96877cb`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45157164248). [CLAUDE 2026-11-23]

- **2026-11-23** · Claude · Anche i compiti svolti online si correggono dalla pagina «Correzione di verifiche e compiti» (Area docente → «Correggi i compiti»): commento per ogni risposta e commento finale, senza punti né voto, con filtri per anno e classe; «Salva» resta riservato e «Mostra all’alunno» rende la correzione leggibile in «I miei lavori». Migrazione Supabase `compiti_correzione`. Commit `57d21d7`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/45146750997). [CLAUDE 2026-11-23]

- **2026-11-21** · Claude · In tutte le 52 pagine con salvataggio c’è la stessa barra in basso: chi è entrato, lo stato del salvataggio («Salvato alle …»), «Salva» ed «Esci». «Esci» sostituisce «Cambia studente», che aveva quattro aspetti diversi e usciva senza salvare: ora salva prima di uscire. Il salvataggio automatico è acceso ovunque (prima in 20 pagine su 52), parte anche quando si chiude o si lascia la pagina e riprova da solo se la rete manca; nella modalità docente resta spento. Corretto anche il ripasso del terzo anno, dove il salvataggio automatico non partiva. Per avere pagine omogenee, i pulsanti di salvataggio propri delle pagine non si vedono più (la barra li usa), i download si chiamano «Scarica PDF/Word», i controlli di completamento «Conferma …», e sono stati tolti i finti «Salva in PDF/Word» di «Progetto di intervento» che mostravano solo «in sviluppo». Prove: 596/596 sulle pagine, scenari in Chrome, Firefox e Safari (`supabase/test/prova_barra.py`). (commit di questa voce) [CLAUDE 2026-11-21 13:20]

- **2026-11-21** · Claude · Il «Fascicolo sulle disabilità» (4SA) si legge meglio: testo più grande, la barra delle fasi resta in vista scorrendo, riquadri con il loro simbolo, sul telefono le tabelle diventano schede con il titolo di ogni colonna, pulsanti in basso che non coprono il testo. Campi e salvataggi invariati; provato in Chrome, Firefox e Safari su telefono, computer e LIM (183 prove superate). È lo stile comune `assets/attivita-lettura.css`, da estendere alle altre attività. (commit di questa voce) [CLAUDE 2026-11-21 11:00]

- **2026-11-21** · Claude · «I miei lavori» ha una nuova veste: in home una scheda in evidenza dai colori pastello lucidi; dentro, illustrazione stilizzata, i lavori al centro e i riferimenti sintetici alle competenze dell’anno, ognuna con il suo simbolo, senza misure né punteggi. (commit di questa voce) [CLAUDE 2026-11-21 09:30]

- **2026-11-20** · Claude · Chi è già entrato in un’attività con classe e codice entra direttamente in «I miei lavori»; «Esci» cancella classe e codice dal browser, così sul computer condiviso chi arriva dopo non entra al posto suo. (commit di questa voce) [CLAUDE 2026-11-20 23:30]

- **2026-11-20** · Claude · Le verifiche sommative di biennio, terza e quarta e la verifica sull’intelligenza artificiale si correggono come «L’operatore sociale»: commento per risposta, punti per sezione, voto dalla griglia della verifica, «Salva» riservato e «Mostra all’alunno»; l’alunno vede la correzione in «I miei lavori». Migrazione Supabase `verifiche_correzione` (commit di questa voce). [CLAUDE 2026-11-20 23:10]

- **2026-11-20** · Claude · Nuova area «I miei lavori»: l’alunno entra con classe e codice di sempre, riprende i lavori e rilegge quelli degli anni precedenti; le grafie sbagliate del codice si uniscono da sole. Nell’Area docente la vista «Accessi alunni» mostra le unioni e i casi da decidere. Migrazione Supabase `area_alunni`; commit `ec63118`, [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/44812335688). [CLAUDE 2026-11-20 22:05]

- **2026-11-20** · Claude · Nell’Area docente gli abbinamenti dei codici alunni (es. un codice scritto male ricondotto a quello giusto) si salvano nel database e valgono da ogni computer e dalla LIM; quelli già fatti in un browser si trasferiscono alla prima apertura. (commit di questa voce)

- **2026-11-20** · Codex · Nell’Area docente, l’anno scolastico ha un selettore proprio e le classi si raccolgono per anno di corso, dalla prima alla quinta. La revisione è in anteprima. [GPT 2026-11-20 14:48]

- **2026-11-20** · Codex · L’Area docente mostra «Lavoro salvato» quando l’elaborato è disponibile senza un dato di avanzamento. La percentuale usa il totale e i campi compilati quando la pagina li registra. [GPT 2026-11-20 14:35]

- **2026-11-20** · Codex · Ogni scheda di classe mostra il suo anno scolastico accanto alla sigla; l’anno è visibile anche nel confronto e nel dettaglio degli elaborati. [GPT 2026-11-20 14:17]

- **2026-11-20** · Codex · Pubblicata l’Area docente con monitoraggio per classe e anno, confronto delle attività e verifica dei codici. (commit `29d0afc`; [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/44741788131)) [GPT 2026-11-20 14:12]

- **2026-11-20** · Codex · I lavori online sono conservati per anno scolastico, calcolato dal sistema in ora italiana a partire dal 1° settembre. Migrazione Supabase `20261120045324`: verificati i 385 salvataggi preesistenti; l’Area docente aggiornata legge l’anno registrato nell’anteprima locale. [GPT 2026-11-20 05:55]

- **2026-11-19** · Codex · Nell’Area docente si confrontano le classi a partire dalla stessa attività e si verificano i codici simili. Gli abbinamenti sono reversibili nel browser e valgono per una sola classe e un solo anno scolastico. Anteprima locale (commit di questa voce). [GPT 2026-11-19 18:07]

- **2026-11-19** · Codex · L’Area docente parte dalle classi. Ogni classe ha un riepilogo, le attività, i lavori degli alunni e i risultati Stroop, con lo storico consultabile per anno scolastico. Anteprima locale (commit di questa voce). [GPT 2026-11-19 17:53]

- **2026-11-18** · Codex · Le indicazioni «Guarda» nelle opere del collage sono più grandi e in un riquadro riconoscibile sia nella teoria sia nell’autoapprendimento. Anteprima locale (commit di questa voce). [GPT 2026-11-18 22:34]

- **2026-11-18** · Codex · Revisione approvata del collage autobiografico per la 2SB: teoria e autoapprendimento a casa, realizzazione in classe. Rilascio Aruba della versione b502bab (commit di questa voce). [GPT 2026-11-18 18:53]

- **2026-11-18** · Codex · Aggiunti all’unità «Riconfigurare la disabilità» della quarta un percorso di teoria e un modulo con esercizi autocorrettivi e cinque domande aperte. I materiali già disponibili restano accessibili. (commit di questa voce)

- **2026-11-18** · Codex · La nuova dispensa del collage entra nella teoria e nell’autoapprendimento. Le prove su origini, materiali, tecniche e usi preparano la riflessione su una situazione personale. Anteprima locale (commit di questa voce). [GPT 2026-11-18 16:47]

- **2026-11-18** · Codex · Nell’autoapprendimento sul collage la 2SB riconosce la tecnica, prova due composizioni e confronta due opere prima di scrivere una definizione e preparare la propria idea. Anteprima locale (commit di questa voce). [GPT 2026-11-18 16:11]

- **2026-11-18** · Codex · Il collage autobiografico ha una pagina di teoria con indice e una di autoapprendimento con risposte, rilettura e preparazione per il lavoro in classe. Anteprima locale (commit di questa voce). [GPT 2026-11-18 15:50]

- **2026-11-18** · Codex · Il collage autobiografico della 2SB si prepara a casa con il video, due risposte brevi e tre appunti da salvare insieme. La realizzazione si svolge in classe. Anteprima locale (commit di questa voce). [GPT 2026-11-18 10:02]

- **2026-11-14** · Codex · La lezione di quinta «Anzianità, società e welfare» approfondisce le risposte ai bisogni emergenti con invecchiamento attivo, cohousing, trasporti e accesso ai servizi. Rilascio Aruba autorizzato per la versione alunni (commit di questa voce). [GPT 2026-11-14 18:03]

- **2026-11-14** · Codex · Rivista la grafica dalla fragilità in avanti con schemi, confronti e una foto sulle attività quotidiane. Rimossi le note del relatore e il relativo accesso dalla pagina per gli alunni. Bozza locale (commit di questa voce). [GPT 2026-11-14 17:49]

- **2026-11-14** · Codex · Revisione di prova di «Anzianità, società e welfare» dalla fragilità in avanti, con Esplora, casi e fonti per lo studio autonomo. In attesa di approvazione (commit di questa voce). [GPT 2026-11-14 17:33]

- **2026-11-13** · Codex · Parole chiave in grassetto nelle sette fasi del laboratorio autobiografico per seguire la spiegazione alla lavagna; testo invariato. (commit di questa voce; revisione locale)

- **2026-11-13** · Codex · Nel laboratorio autobiografico le due mappe distinguono l’area della crescita dal momento del cambiamento. La lettera è una traccia facoltativa e la condivisione resta a scelta di chi scrive. (commit di questa voce; revisione locale)

- **2026-11-11** · Codex · Rimossi i riferimenti all’istituto dai testi della presentazione «Anzianità, società e welfare» e dalla sua scheda. (commit di questa voce)

- **2026-11-11** · Codex · La lezione di quinta sull’anzianità spiega senescenza, comorbilità, fragilità e bisogno di assistenza, con un caso finale su ADL e IADL. (commit di questa voce)

- **2026-11-11** · Codex · Nel Quinto anno è disponibile la presentazione per la LIM «Anzianità, società e welfare», con note per chi presenta e un’attività sul quartiere. (commit di questa voce)

- **2026-11-10** · Claude · La verifica dell’operatore sociale si apre con classe e codice studente, senza password e da qualsiasi dispositivo: così gli studenti rivedono anche la correzione da casa o da un altro Chromebook. (commit di questa voce)

- **2026-11-09** · Codex · La verifica dell’operatore sociale mostra un voto provvisorio quando il docente deve ancora verificare un quesito. (commit di questa voce)

- **2026-11-09** · Codex · L’Area docente riunisce gli elaborati delle versioni A e B e apre le valutazioni in lettura, con modifica su richiesta. (commit di questa voce)

- **2026-11-09** · Codex · Nella verifica dell’operatore sociale risposte, commenti e voto sono evidenziati. Il docente può salvare una valutazione per sezione e decidere quando mostrarla nell’elaborato dell’alunno. (commit di questa voce)

- **2026-11-06** · Codex · Le risposte aperte consegnate mostrano nell’Area docente un commento di correzione individuale e modificabile. (commit di questa voce)

- **2026-11-06** · Codex · Nell’Area docente, le scelte della verifica sull’operatore sociale mostrano tutte le alternative e distinguono la risposta dell’alunno dalla soluzione motivata. (commit di questa voce)

- **2026-11-06** · Codex · Il collegamento diretto a Biennio → Verifiche apre l’elenco senza il modulo per le annotazioni. Ogni prova richiede le proprie credenziali. (commit di questa voce)

- **2026-11-06** · Claude · Nella pagina del collage autobiografico c’è un video di tre minuti (voce Isabella, sottotitoli attivabili) che spiega tecnica e svolgimento del laboratorio; in apertura il pulsante «Guarda il video» porta direttamente al lettore. (commit di questa voce)

- **2026-11-06** · Codex · Aggiunta la Versione B della verifica di terza «L’operatore sociale», con consegne in sequenza e modello cartaceo. (commit di questa voce)

- **2026-11-05** · Codex · La verifica di terza alterna risposte aperte, scelte visibili e costruzione della rete. L’alunno formula e rivede la propria proposta; il PDF segue la nuova edizione. (commit di questa voce)

- **2026-11-05** · Codex · Riprogettata la verifica di terza «L’operatore sociale» con abbinamenti, mappe da esplorare e un nuovo dato dopo la proposta iniziale. Aggiornato il modello cartaceo e conservate le prove già avviate nella loro edizione. (commit di questa voce)

- **2026-11-05** · Codex · Aggiunto nell’Area docente il PDF A4 della verifica «L’operatore sociale» di terza, da scaricare per stampare anche senza connessione. (commit di questa voce)

- **2026-11-05** · Codex · Verifica digitale di terza «L’operatore sociale» in Biennio → Verifiche, con password della prova e salvataggio riservato. L’Area docente permette di leggere gli elaborati e scaricare un testo senza codice studente per la correzione assistita. (commit di questa voce)

- **2026-11-03** · Claude · Educazione civica, «Dall’informazione alla partecipazione»: testo della pagina dimezzato e riscritto in forma manualistica, con le parole chiave in evidenza; scheda e salvataggi invariati. (commit `d073fe8`; [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/41734361008))
- **2026-11-03** · Claude · Educazione civica, «Dall’informazione alla partecipazione»: nuova sezione «Video e dispensa» con il video verticale di ripasso e la dispensa in PDF per la verifica orale; la dispensa compare anche nella UDA 9 della pagina di terza. (commit `63cd549`; [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/41674927708))

## Ottobre 2026

- **2026-10-25** · Codex · Nuova sezione «Valutazione artefatti e attività laboratoriali»: quattro rubriche di cinque criteri, scelta dell’anno, schede individuali o di gruppo e graduatoria facoltativa. Nomi da inserire a mano; dati conservati nel browser, con copia, esportazione e stampa. (commit `13dc0d7`; [rilascio Aruba verificato](https://github.com/SalvaPicconi/metodologieoperative/actions/runs/40192244926))

- **2026-10-25** · Claude · Il modello per i materiali nuovi è anche su Google Drive, in `00_ECOSISTEMA_AI/20_DIDATTICA/nuovo-materiale-pacchetto-uda.md`, per gli agenti fuori dal repository. (ramo `claude/modello-materiali`)

- **2026-10-25** · Claude · Il modello per i materiali nuovi è ora su `main` (PR #32) e sul ramo Aruba, dove lo leggono Claude e Codex; online non compare. (Aruba `da27597`, run «Pubblica su Aruba» n. 17 riuscito, nessun file del sito cambiato)

- **2026-10-25** · Claude · Nessun cambiamento visibile: scritto il modello per trasformare una fonte del docente in un pacchetto per UDA (spiegazione per la LIM, esercitazioni in tre livelli, laboratorio con strumento Word, verifica), in `.claude/skills/nuovo-materiale/`, esclusa dal sito. (ramo `claude/modello-materiali`)

- **2026-10-25** · Claude · Pubblicate su Aruba le UDA in un unico riquadro nelle pagine anno. (Aruba `e4321bd`, run «Pubblica su Aruba» n. 16 riuscito, 7 file online verificati)

- **2026-10-25** · Claude · Pagine anno: ogni UDA è un unico riquadro, con il titolo in alto e sotto i contenuti e le attività; tolto il rimando «UDA … nel programma», che ripeteva la riga delle schede. Non ancora pubblicato su Aruba. (ramo `claude/ordine-uda`)

- **2026-10-25** · Claude · Pubblicati su Aruba i titoli dei blocchi per contenuto, con la UDA come rimando ai Programmi. (Aruba `fdccc2d`, run «Pubblica su Aruba» n. 15 riuscito, 7 file online verificati)

- **2026-10-25** · Claude · Nelle pagine anno il titolo di ogni blocco è il contenuto; la UDA resta come rimando discreto che apre la UDA nei Programmi. Non ancora pubblicato su Aruba. (ramo `claude/ordine-uda`)

- **2026-10-25** · Claude · Pubblicate su Aruba le pagine anno riordinate per UDA. (Aruba `af5e5d4`, run «Pubblica su Aruba» n. 14 riuscito, 6 file online verificati)

- **2026-10-25** · Claude · Pagine anno riordinate: i materiali stanno sotto la UDA a cui servono, con numero e titolo del programma e nello stesso ordine (nel biennio prima le UDA di prima, poi quelle di seconda); nessun materiale modificato. I link «← Materiali dell'anno» ora portano al blocco giusto. Non ancora pubblicato su Aruba. (ramo `claude/ordine-uda`)

- **2026-10-24** · Claude · Pubblicata su Aruba la Compresenza rivista (materiali per argomento, test di Stroop, storie sui pregiudizi, glossario) con i ritocchi alla verifica IA. (Aruba `e2a7663`, run «Pubblica su Aruba» n. 13 riuscito, 8 file online verificati)

- **2026-10-24** · Claude · Compresenza rivista: materiali ordinati per argomento (pregiudizio; attenzione e test di Stroop), test di Stroop e storie sui pregiudizi nei colori del logo, con titoli a norma; le storie si leggono anche dal telefono e spiegano le tre parti del pregiudizio; pregiudizio, stereotipo e test di Stroop nel glossario. Salvataggi invariati. Non ancora pubblicato su Aruba. (ramo `claude/compresenza-materiali`)

- **2026-10-24** · Claude · Pubblicata su Aruba la sezione Intelligenza artificiale rivista (percorso in sei fasi, versione semplificata, verifica) e il glossario con IA, prompt e bias algoritmico. (Aruba `cb0d5b4`, run «Pubblica su Aruba» n. 12 riuscito, 4 file online verificati)

- **2026-10-24** · Claude · Verifica IA: tolto uno sblocco «?docente=1» rimasto per errore nello stile (non funzionava); titolo della versione semplificata a norma. Non ancora pubblicato su Aruba. (ramo `claude/ia-materiali`)

- **2026-10-24** · Claude · Intelligenza artificiale rivista: percorso in sei fasi, versione semplificata e verifica con i colori del logo e i caratteri del sito, titoli e testi in italiano scolastico (domande della verifica invariate); IA, prompt e bias algoritmico nel glossario. Salvataggi invariati. Non ancora pubblicato su Aruba. (ramo `claude/ia-materiali`)

- **2026-10-24** · Claude · Pubblicato su Aruba il Laboratorio rivisto (manipolativi, autobiografico, animazione, colori del logo su dipendenze, infanzia, collage ed educazione civica). (Aruba `2bc2496`, run «Pubblica su Aruba» n. 11 riuscito, 16 file online verificati)

- **2026-10-24** · Claude · Laboratorio rivisto: i laboratori manipolativi e il laboratorio autobiografico riscritti con schemi (l'autobiografico ora mostra tutte e sette le fasi in una pagina), animazione con titoli a norma, colori del logo su dipendenze, infanzia, collage ed educazione civica; tre termini nuovi nel glossario. Salvataggi invariati. Non ancora pubblicato su Aruba. (ramo `claude/laboratorio-materiali`)

- **2026-10-24** · Claude · Pubblicate su Aruba le due pagine di quinta (caso professionale; relazione e seconda prova) con il glossario aggiornato. (Aruba `7c5159d`, run «Pubblica su Aruba» n. 10 riuscito, 6 file online verificati)

- **2026-10-24** · Claude · Quinto anno: prime due pagine di teoria ed esercizi, «Il caso professionale» (UDA 8) e «La relazione professionale e la seconda prova» (UDA 7, quadro del D.M. 164/2022), collegate ai Programmi; glossario con otto termini di quinta. Non ancora pubblicato su Aruba. (ramo `claude/quinto-materiali`)

- **2026-10-24** · Claude · Pubblicati su Aruba biennio, terzo e quarto rivisti, con il glossario allargato; il PDF della verifica di quarta non è più raggiungibile (410). (Aruba `07b8d8f`, run «Pubblica su Aruba» n. 8 riuscito, 37 file online verificati)

- **2026-10-24** · Claude · Quarto anno rivisto: la pagina sulle disabilità ha i tre modelli a confronto, lo schema dell'ICF, la linea del tempo delle leggi e le parole del D.Lgs. 62 in tabella; fascicolo, guida e verifica nei colori del logo (verifica aggiornata al 2025/2026). Il PDF della verifica protetta non va più online. Glossario con sei termini nuovi. Salvataggi invariati. Non ancora pubblicato su Aruba. (ramo `claude/quarto-materiali`)

- **2026-10-24** · Claude · Terzo anno rivisto: servizi sociosanitari con teoria riscritta, schemi e livelli essenziali a confronto; le versioni intermedia e semplificata diventano quelle di «Dai bisogni ai servizi»; l'équipe presenta le figure in tabelle «chi fa che cosa»; il modulo sul progetto d'intervento ha le sette domande in schede; ripasso, guida e verifica nei colori del logo. Glossario con sette termini nuovi. Salvataggi invariati. Non ancora pubblicato su Aruba. (ramo `claude/terzo-materiali`)

- **2026-10-24** · Claude · Biennio rivisto: le pagine dei materiali prendono i colori del logo, una tinta per pagina, con indici, schemi (ciclo della progettazione, piramide di Maslow, diamante del welfare, linea del tempo delle leggi) e paragrafi più brevi; la progettazione torna a stampare. Gruppi diventa «Il gruppo e l'auto mutuo aiuto», l'animazione ha un argomento e una UDA propria (1ª, UDA 10), tre Word sui bisogni vanno in archivio, il glossario si allarga. Salvataggi invariati. Non ancora pubblicato su Aruba. (ramo `claude/biennio-materiali`)

- **2026-10-24** · Claude · Colori del sito cambiati in rosa e blu: il rosa del logo SSAS accanto al blu notte, fondo chiaro al posto del beige, anche nelle pagine di Educazione civica, Programmi e nei laboratori già rifatti. (Aruba `a0c2e06`, run «Pubblica su Aruba» n. 6 riuscito, 19 file online verificati)

- **2026-10-24** · Claude · Nuova home con le sole voci da aprire, in tre livelli (classi, metodi e laboratori, docente) e nello stesso ordine del menu; Educazione civica e Intelligenza artificiale entrano in «Metodi e laboratori». Testata unica, briciole «Sei qui» con pagina precedente e successiva, e veste grafica di Educazione civica estesa a tutto il sito; «Anno di prova» non compare più in menu e home. (Aruba `3cce13b`, run «Pubblica su Aruba» n. 4 riuscito, 28 file online verificati)

- **2026-10-24** · Claude · Istruzioni di progetto aggiornate: il sito si pubblica su Aruba dal ramo `codex/aruba-metodologieoperativessas`, non da `main`; procedura di rilascio e ripristino senza GitHub Pages in `CLAUDE.md`, `AGENTS.md` e `ARUBA.md`. Nessun file pubblico cambiato. (ramo Aruba e `main`, solo documentazione)

- **2026-10-23** · Codex · Percorso sull'operatore sociale: compilazione e salvataggi disponibili solo dopo il recupero delle risposte, con avviso durante l'attesa e protezione anche premendo Salva con la connessione lenta. Verificati in locale anche gli ultimi salvataggi dalle vecchie tappe 5, 6 e 7; rilascio Aruba ancora in attesa della fine della lezione.

- **2026-10-23** · Claude · Percorso sull'operatore sociale: prima della pubblicazione su Aruba, corretto un caso in cui la pagina nuova avrebbe potuto salvare prima di caricare le risposte di chi entra lentamente. La versione online non ne era toccata.

- **2026-10-23** · Claude · Biennio, percorso sull'operatore sociale: dalla tappa 5 in poi da 12 a 7 tappe più Casa Serena come appendice facoltativa per la seconda. Testi lunghi in riquadri chiusi, esercizi ripetuti nelle «Attività extra»; nessuna risposta degli studenti persa, chi era avanti ritrova la tappa giusta. (main `42f1edc`; Aruba da pubblicare)

- **2026-10-22** · Codex · Predisposta la pubblicazione diretta da GitHub ad Aruba: caricamento dei soli file modificati, verifica e conservazione dei file esistenti. Attivazione subordinata al secret FTP. (ramo Aruba)

- **2026-10-22** · Codex · Aggiunta alla home l’anteprima di condivisione di Metodologie Operative SSAS: copertina dedicata, titolo e descrizione per i social. Contenuti e salvataggi invariati. (Aruba)

- **2026-10-22** · Codex · Preparata l’esportazione per metodologieoperativessas.it su Aruba, con collegamenti e PWA adattati e gli stessi salvataggi Supabase. Funzioni protette compatibili e verificate su Supabase; adattato il sito all’indirizzo www richiesto da Aruba, pubblicazione e collaudo in corso. (migrazione Aruba)

- **2026-10-21** · Codex · Nella finestra di accesso, i pulsanti «Entra come ospite» e «Genera codice» hanno ora una scritta scura e leggibile su sfondo bianco. Correzione verificata localmente nelle pagine che condividono il componente. (anteprima locale)

- **2026-10-20** · Codex · Il laboratorio di cittadinanza «Dall’informazione alla partecipazione» è ora raggiungibile anche da Metodi e laboratori, nella sezione Laboratorio, senza duplicare la pagina già disponibile per la terza. (pubblicazione su `main`)

- **2026-10-16** · Codex · Infanzia: nuova apertura sulla progettazione per i 3–6 anni, con criteri leggibili e collage presentato come applicazione. Campi, progetto Word e repertorio conservati; rilascio autorizzato. (contenuti `39ec68a`)

- **2026-10-16** · Codex · Nuova sezione Educazione civica e percorso di terza «Dall’informazione alla partecipazione»: ricerca autonoma, scheda salvabile e stampabile, otto slide, PowerPoint e schema PDF. Collegati terza e Programmi; raccordo civico locale e rubrica da completare. (contenuti `e3604a2`; pubblicazione autorizzata)

- **2026-10-16** · Codex · Terza, infanzia: completati nella pagina e nel progetto Word i sei criteri per scegliere i materiali; chiarito il focus della prova e corretta l’impaginazione. Collaudo locale concluso e rilascio autorizzato. (contenuti `131767a`, `2bc3f81`)

- **2026-10-15** · Codex · Terza, infanzia: progetto per i 3–6 anni dal collage già disponibile, con scheda Word, prova dell’allestimento e revisione. Tre sintesi salvabili e confronto anonimo alla LIM; materiali precedenti conservati. (anteprima locale)

- **2026-10-15** · Codex · Terza, SerD: primo colloquio con Marco, schede Word per i ruoli e resoconto con bozza di piano. Ascolto e gestione del rifiuto, conservando diario e materiali precedenti. (`870cfca`)

- **2026-10-15** · Codex · Terza: il caso Lucia ora comprende il dossier Word, la scelta motivata fra griglia e mappa, schede simulate sull’accesso ai servizi e revisione dopo una nuova informazione. Le risposte precedenti sono conservate; confronto anonimo sulla LIM. (`5a21642`)

- **2026-10-15** · Codex · Terza: il caso Rosa comprende la revisione dopo la telefonata della figlia, un verbale Word e le risposte anonime per la LIM. Corretti gli esempi D2/D3 del collage naturale, conservando la scheda. (`11e97e3`)

- **2026-10-15** · Codex · Lezione di prima sui bisogni e la relazione d’aiuto: schema originale, sei tappe, casi guidati e scheda Word. Collegata alla UDA 5 e al catalogo del biennio. (`c5a37a1`)

- **2026-10-14** · Codex · Separate le 16 UDA Carola in una sezione con password e catalogo protetto sul server; restano pubbliche le 43 UDA Picconi e integrate. Numeri, contenuti, annotazioni e pianificazioni già salvate conservati.

- **2026-10-14** · Codex · Programmi per i colleghi: consultazione diretta, nuova veste grafica e tempi lasciati al docente. Prima: profilo dell’operatore, bisogni e titolo di educazione civica corretti; sei allegati originali recuperati. Separazione della programmazione Carola rinviata. (`233797e`)

- **2026-10-14** · Claude · Tappa 4, «Proprietà per proprietà» riscritta come «Confronta le due reti: cinque domande»: domande semplici, scelta Giulia/Marco/uguale, la frase del racconto come indizio e un esempio svolto; risposte già date conservate.
- **2026-10-14** · Claude · Mappa della rete: ogni legame ha la sua natura, rapporto informale o formale, indipendente dai nodi (la zia può avere un rapporto informale con Giulia e uno formale con la coordinatrice); le mappe già salvate non cambiano.
- **2026-10-13** · Codex · Collage autobiografico: flusso unico con teoria e dodici opere prima della scelta; nucleo inserito con un clic e due domande semplici da scrivere con esempi. Nuova veste bianco caldo e blu, materiali illustrati e risposte precedenti conservate. (`dd192b4`)
- **2026-10-13** · Codex · Collage autobiografico di seconda: nuclei ed emozioni, foto facoltative, materiali spiegati, dodici opere autentiche e riquadro UDA; conservati i campi precedenti e corretto il ripristino delle risposte locali. (`d274537`)
- **2026-10-12** · Claude · «Mappe di rete» si apre su «Un alunno alla volta»: nome grande e le sue due mappe, Giulia e Marco, con ◀ ▶ e frecce della tastiera per passare al successivo.
- **2026-10-12** · Claude · «Lavori della classe» → «Mappe di rete»: vista per alunno con la mappa di Giulia e quella di Marco affiancate (resta la vista per caso).
- **2026-10-12** · Claude · Mappa della rete: il pulsante «🔄 Ho sbagliato: scambia Giulia e Marco» corregge chi ha attribuito la mappa al caso sbagliato, senza toccare i disegni.
- **2026-10-12** · Claude · Percorso «Operatore sociale», tappa 4: gli studenti disegnano tutte e due le reti, Giulia e Marco, salvate separatamente (chi aveva già una mappa indica di chi è, senza perderla); il docente le vede divise per caso in «Lavori della classe».
- **2026-10-12** · Claude · «Lavori della classe» si apre direttamente sulle mappe di rete disegnate dagli studenti (nuova scheda «🕸️ Mappe di rete»); le mappe compaiono anche, senza nomi, in «📊 Risposte della classe» della modalità LIM alla tappa 4.
- **2026-10-12** · Claude · Percorso «Operatore sociale» (biennio): nuovo pannello docente «📋 Lavori della classe» con la mappa colorata studenti × tappe, la bacheca delle risposte di tutti per tappa (mappe di rete comprese) e il quaderno di ogni studente; si possono nascondere i nomi per la LIM. La mappa della rete è più leggibile (legami curvi che non passano sulla Persona, nodi trascinabili) e gli studenti possono rinominare, cambiare o eliminare nodi e legami anche dopo il salvataggio.
- **2026-10-12** · Claude · In Compresenza le storie e le griglie sui pregiudizi (pagina per la LIM e due schede Word), collegate anche all'UDA «Pregiudizio, autorità e percezione» di seconda.
- **2026-10-07** · Claude · Nei Programmi ogni UDA ha il bottone «＋ Programmazione», con o senza password: le UDA scelte compaiono in una barra in basso e passano alla Programmazione individuale per il Word.
- **2026-10-07** · Claude · Creato questo registro, con la regola di aggiornarlo a ogni sessione.
- **2026-10-07** · Claude · Nuova pagina «Programmazione individuale»: si scelgono classe e UDA e si scarica il piano di lavoro in Word sul modello di istituto. (`4a5ca5f`)
- **2026-10-07** · Claude · Applicate le annotazioni di revisione dei Programmi del 20 settembre: UDA di compresenza, laboratorio e orientamento visibili anche nelle loro pagine (nuova «Attività di orientamento»), gioco spostato in terza, tolto dalla prima il doppione sui gruppi, UDA 4 di quarta rinominata «Portare un caso in équipe». (`4a5ca5f`)
- **2026-10-07** · Claude · Keep-alive di Supabase rifatto con la chiave pubblica e una query vera. (`695bc48`)

## Settembre 2026

- **2026-09-26** · Claude · Risposte degli studenti protette: la tabella non si legge più liberamente; salvano online anche peer tutoring 2026-27 e verifiche. (`afcd534`, `f54061c`)
- **2026-09-26** · Claude · Revisione dei testi completata: glossario unico, nuove versioni di équipe (terzo) e disabilità (quarto) accanto alle vecchie, welfare del biennio riscritto, quiz con il perché, titoli del catalogo uniformati. (`06e4604` e precedenti)
- **2026-09-25** · Claude · Correzioni urgenti dalla revisione dei testi, materiali collegati alle UDA (riga «Nel programma»), parole chiave uniformate, doppioni archiviati. (`0080201` e precedenti)
