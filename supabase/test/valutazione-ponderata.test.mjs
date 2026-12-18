// Collaudo della valutazione ponderata (migrazione 20261218150000_valutazione_ponderata.sql) e dei conti
// della media (assets/valutazione-ponderata.js), su PGlite con soli dati inventati.
// Eseguire da supabase/test con Node dopo aver installato le dipendenze: node valutazione-ponderata.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const leggi = nome => readFileSync(new URL(nome, import.meta.url), 'utf8');
const V = createRequire(import.meta.url)('../../assets/valutazione-ponderata.js');

// ---- 1. Conti della media ----
assert.equal(V.votoNumero('7,5'), 7.5);
assert.equal(V.votoNumero('6,5 (provvisorio: 3 micro-tappe su 10)'), 6.5);
assert.equal(V.votoNumero('11'), null);
assert.equal(V.votoNumero('ottimo'), null);
const m = V.media([
    { voto: '6', peso: 1, competenze: ['C2'] },
    { voto: '9', peso: 3, competenze: ['C2', 'C5'] },   // verifica su due UDA: conta per entrambe
    { voto: '7', peso: 2, competenze: [] },             // trasversale: solo nella complessiva
    { voto: '', peso: 3, competenze: ['C1'] }           // senza voto: non conta
]);
assert.equal(m.complessiva, 7.83);                     // (6 + 27 + 14) / 6
assert.deepEqual(m.competenze.map(c => [c.competenza, c.media, c.livello]),
    [['C2', 8.25, 'intermedio'], ['C5', 9, 'avanzato']]);
assert.equal(V.livello(5.99), 'non raggiunto');
assert.equal(V.livello(7.49), 'base');
assert.deepEqual(V.periodo('2027-01-31T22:30:00Z'), { anno: 2026, quadrimestre: 1 });   // 23:30 a Roma
assert.deepEqual(V.periodo('2027-01-31T23:30:00Z'), { anno: 2026, quadrimestre: 2 });   // 1° febbraio
assert.deepEqual(V.votoAutomatico({ gls_voto_tappe: '8,5' }, 'gls_voto_tappe'), { voto: 8.5, testo: '8,5', provvisorio: false });

// ---- 2. Migrazione ----
const db = await PGlite.create({ extensions: { pgcrypto } });
try {
    await db.exec(leggi('baseline.sql'));
    await db.exec(`insert into public.progress(class_code, student_code, page_path, school_year, updated_at, data) values
        ('2SB','rossim','/materiali/biennio/gruppi_lavoro_sociale_autoapprendimento.html',2026,'2026-12-10 10:00+01','{"gls_voto_tappe":"8"}'),
        ('2SB','bianchil','/materiali/biennio/gruppi_lavoro_sociale_autoapprendimento.html',2026,'2026-12-11 10:00+01','{}')`);
    await db.exec(leggi('../area-alunni.sql'));
    const prima = (await db.query("select md5(string_agg(id::text||data::text, ',' order by id)) h from public.progress")).rows[0].h;
    await db.exec(leggi('../migrations/20261218150000_valutazione_ponderata.sql'));
    await db.exec(leggi('../migrations/20261218150000_valutazione_ponderata.sql'));      // si può riapplicare
    const dopo = (await db.query("select md5(string_agg(id::text||data::text, ',' order by id)) h from public.progress")).rows[0].h;
    assert.equal(dopo, prima, 'progress non deve cambiare');

    await db.exec('set role anon');
    // Senza sessione docente: tutto rifiutato; tabelle private irraggiungibili.
    for (const q of ["select public.valutazioni_docente_classi('x', 2026)",
                     "select public.valutazioni_laboratorio_elenco('x', 2026)",
                     `select public.valutazioni_laboratorio_salva('x', '{}')`,
                     `select public.valutazioni_registro_conferma('x', '{}')`]) {
        await assert.rejects(db.query(q), e => e.code === '42501', q);
    }
    await assert.rejects(db.query('select * from private.valutazioni_laboratorio'), e => e.code === '42501');

    const { rows: [accesso] } = await db.query("select * from public.progress_docente_accesso('password-di-collaudo')");
    const t = accesso.token;
    const chiama = async (f, ...a) => (await db.query(`select public.${f}(${a.map((_, i) => '$' + (i + 1)).join(',')}) r`, a)).rows[0].r;

    // Classi e alunni riconosciuti dai salvataggi (area-alunni li ha già unificati).
    const classi = await chiama('valutazioni_docente_classi', t, 2026);
    const seconda = classi.find(c => c.sigla === '2SB');
    assert.deepEqual(seconda.alunni.map(a => a.codice), ['BIANCHIL', 'ROSSIM']);

    // Voto di laboratorio: codice scritto in minuscolo e con spazi → normalizzato e collegato al profilo.
    const voce = { school_year: 2026, classe: '2sb', codice: ' rossim ', attivita: 'uda:secondo:9',
                   titolo: 'Prova esperta · Condurre un cerchio di auto mutuo aiuto', peso: 3, competenze: ['C2'],
                   data: '2026-12-15', voto: '7,5', punteggi: [4, 4, 3, 4, 4], commento: 'Buona conduzione.' };
    const salvato = await chiama('valutazioni_laboratorio_salva', t, voce);
    assert.equal(salvato.classe, '2SB');
    assert.equal(salvato.codice, 'ROSSIM');
    assert.equal(Number(salvato.voto), 7.5);
    assert.ok(salvato.profilo_id, 'collegato al profilo dell\'alunno');
    // Stessa attività, stesso giorno: aggiorna, non duplica. Punteggi incompleti → non salvati.
    const aggiornato = await chiama('valutazioni_laboratorio_salva', t, { ...voce, voto: '8', punteggi: [4, null, 3, 4, 4] });
    assert.equal(aggiornato.id, salvato.id);
    assert.equal(Number(aggiornato.voto), 8);
    assert.equal(aggiornato.punteggi, null);
    // Alunno scritto a mano, senza lavori sul sito: ammesso, senza profilo.
    const nuovo = await chiama('valutazioni_laboratorio_salva', t, { ...voce, codice: 'verdia', voto: '6' });
    assert.equal(nuovo.profilo_id, null);
    // Voti e pesi non validi: rifiutati.
    await assert.rejects(chiama('valutazioni_laboratorio_salva', t, { ...voce, voto: '11' }), e => e.code === '22023');
    await assert.rejects(chiama('valutazioni_laboratorio_salva', t, { ...voce, voto: 'otto' }), e => e.code === '22023');
    await assert.rejects(chiama('valutazioni_laboratorio_salva', t, { ...voce, peso: 4 }), e => e.code === '23514');
    await assert.rejects(chiama('valutazioni_laboratorio_salva', t, { ...voce, competenze: ['C11'] }), e => e.code === '23514');

    let elenco = await chiama('valutazioni_laboratorio_elenco', t, 2026, '2SB');
    assert.equal(elenco.length, 2);
    assert.ok(await chiama('valutazioni_laboratorio_annulla', t, nuovo.id));
    elenco = await chiama('valutazioni_laboratorio_elenco', t, 2026, null);
    assert.deepEqual(elenco.map(v => v.codice), ['ROSSIM']);
    // Risalvare un voto annullato lo riattiva.
    await chiama('valutazioni_laboratorio_salva', t, { ...voce, codice: 'verdia', voto: '6,5' });
    assert.equal((await chiama('valutazioni_laboratorio_elenco', t, 2026, '2sb')).length, 2);

    // Registro: conferma del voto proposto, poi modifica.
    const proposta = { media: 7.83, livello: 'intermedio', competenze: [{ competenza: 'C2', media: 8.25, livello: 'intermedio' }] };
    const conferma = await chiama('valutazioni_registro_conferma', t, { school_year: 2026, classe: '2SB', codice: 'rossim',
        quadrimestre: 1, proposta, voto: '8', livelli: { C2: 'intermedio' }, nota: '' });
    assert.equal(Number(conferma.voto), 8);
    const modifica = await chiama('valutazioni_registro_conferma', t, { school_year: 2026, classe: '2SB', codice: 'ROSSIM',
        quadrimestre: 1, proposta, voto: '8,5', livelli: { C2: 'avanzato' }, nota: 'Progressi costanti.' });
    assert.equal(modifica.id, conferma.id);
    await assert.rejects(chiama('valutazioni_registro_conferma', t, { school_year: 2026, classe: '2SB', codice: 'ROSSIM',
        quadrimestre: 3, proposta, voto: '8' }), e => e.code === '23514');
    await assert.rejects(chiama('valutazioni_registro_conferma', t, { school_year: 2026, classe: '2SB', codice: 'ROSSIM',
        quadrimestre: 1, proposta, voto: '8', livelli: { C2: 'ottimo' } }), e => e.code === '22023');
    const registro = await chiama('valutazioni_registro_elenco', t, 2026, '2sb');
    assert.equal(registro.length, 1);
    assert.equal(registro[0].nota, 'Progressi costanti.');
    assert.deepEqual(registro[0].livelli, { C2: 'avanzato' });
    assert.ok(registro[0].confermato_il);

    console.log('Valutazione ponderata verificata: conti della media, accesso docente, voti di laboratorio, annullamento, registro.');
} finally {
    await db.close();
}
