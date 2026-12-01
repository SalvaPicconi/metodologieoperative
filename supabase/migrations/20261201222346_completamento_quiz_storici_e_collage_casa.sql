-- Le due rappresentazioni di ogni quiz valgono come una sola consegna.
update private.regole_completamento_lavori as regola
   set unita = (
       select array_agg(
           case
               when campo ~ '^q([1-9]|1[0-4])$'
                   then campo || ';_learningPathState|quizAnswers|' || (substring(campo from 2)::integer - 1)::text
               else campo
           end order by posizione
       )
       from unnest(regola.unita) with ordinality as voce(campo, posizione)
   )
 where regola.chiave = 'compito-servizi-autoapprendimento';

-- La consegna online termina con gli appunti. Titolo e spiegazione seguono la realizzazione in classe.
update private.regole_completamento_lavori
   set unita = array_remove(array_remove(unita, 'title'), 'collage_variante')
 where chiave = 'compito-collage-autobiografico';
