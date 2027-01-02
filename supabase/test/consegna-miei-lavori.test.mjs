// Collaudo di «Consegna» in «I miei lavori»: dati inventati, nessun collegamento al progetto remoto.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
const leggi = n => readFileSync(new URL(n, import.meta.url), 'utf8');
const db = await PGlite.create({ extensions: { pgcrypto } });
const risposte = n => JSON.stringify(Object.fromEntries(Array.from({ length: n }, (_, i) => [`q${i}`, 'x'])));
await db.exec(leggi('baseline.sql'));
await db.query(`insert into public.progress(class_code, student_code, page_path, school_year, data) values
    ('3SB','primo','/a.html',2026,$1), ('3SB','primo','/b.html',2026,$2), ('3SB','primo','/c.html',2026,$1),
    ('3SB','primo','/d.html',2026,$1), ('3SB','primo','/e.html',2026,$3), ('3SB','altro','/a.html',2026,$1),
    ('2SB','primo','/a.html',2025,$1)`, [risposte(20), risposte(5), JSON.stringify({ ...JSON.parse(risposte(20)), _anim_consegnato: true })]);
for (const f of ['area-alunni.sql', 'verifiche-correzione.sql', 'docente-avvisi.sql']) await db.exec(leggi('../' + f));
await db.exec(`alter table private.verifiche_elenco add column if not exists tipo text not null default 'verifica'`);
// La migrazione dell'85% aggiorna anche le verifiche protette: servono le loro tabelle.
for (const f of ['verifica-operatore-terza.sql', 'verifica-operatore-terza-cartacea.sql', 'verifica-operatore-terza-interattiva.sql',
    'verifica-operatore-terza-chiave-docente.sql', 'verifica-operatore-terza-commenti-docente.sql',
    'verifica-operatore-terza-restituzione.sql', 'docente-riepilogo-valutazioni.sql']) await db.exec(leggi('../' + f));
for (const f of readdirSync(new URL('../migrations/', import.meta.url)).sort())
    if (/_completamento_compiti_85\.sql$|_regole_completamento.*classe.*\.sql$/.test(f)) await db.exec(leggi('../migrations/' + f));
await db.exec(`create table if not exists private.regole_completamento_lavori_classe(chiave text, school_year int, class_code text, unita text[]);
    create or replace function private.alunni_anno_corrente() returns integer language sql stable set search_path to '' as $$ select 2026; $$;
    insert into private.alunni_pagine(page_path,titolo,abilitata) select '/'||x||'.html',x,true from unnest(array['a','b','c','d','e']) x on conflict do nothing;
    insert into private.verifiche_elenco(page_path,chiave,titolo,tipo) select '/'||x||'.html','k-'||x,x,case x when 'd' then 'verifica' else 'compito' end from unnest(array['a','b','c','d','e']) x;
    insert into private.regole_completamento_lavori(chiave,unita) select 'k-'||x, array(select 'q'||i from generate_series(0,19) i) from unnest(array['a','b','c','d','e']) x;
    insert into private.verifiche_correzioni(progress_id,bozza,pubblicata) select id,'{"voto":"8"}','{"voto":"8","nota":"ok"}' from public.progress where page_path='/c.html';`);
if (!(await db.query(`select 1 from pg_proc where proname='stato_completamento_lavoro' and pronargs=6`)).rows.length)
    await db.exec(`create function private.stato_completamento_lavoro(a text,b jsonb,c jsonb,d boolean,e text,f integer) returns text language sql stable set search_path to '' as $$ select private.stato_completamento_lavoro(a,b,c,d) $$;`);
const impronta = () => db.query('select id, data, updated_at from public.progress order by id');
const prima = await impronta();
await db.exec(leggi('../migrations/20270102200000_consegna_miei_lavori.sql'));
await db.exec(leggi('../migrations/20270102200000_consegna_miei_lavori.sql'));           // ripetibile
await db.exec('set role anon');
const entra = async c => (await db.query(`select * from public.alunni_accesso('3sb',$1)`, [c])).rows[0].token;
const token = await entra('primo'), altro = await entra('altro');
const lavori = async t => Object.fromEntries((await db.query('select * from public.alunni_lavori($1)', [t])).rows.map(r => [`${r.page_path}:${r.school_year}`, r]));
let l = await lavori(token);
const segni = r => [r.meta.daConsegnare, r.meta.consegnato];
assert.deepEqual(segni(l['/a.html:2026']), [true, false], 'completo: da consegnare');
assert.deepEqual(segni(l['/b.html:2026']), [false, false], 'incompleto');
assert.deepEqual(segni(l['/c.html:2026']), [false, false], 'ha già il voto');
assert.deepEqual(segni(l['/d.html:2026']), [false, false], 'verifica');
assert.deepEqual(segni(l['/e.html:2026']), [false, true], 'consegna propria della pagina');
if (l['/a.html:2025']) assert.deepEqual(segni(l['/a.html:2025']), [false, false], 'anno passato');
const consegna = (t, id) => db.query('select public.alunni_lavoro_consegna($1,$2) r', [t, id]);
const id = l['/a.html:2026'].id;
await assert.rejects(consegna(altro, id), e => e.hint === 'non_trovato');
await assert.rejects(consegna(token, l['/b.html:2026'].id), e => e.hint === 'incompleto');
await assert.rejects(consegna(token, l['/c.html:2026'].id), e => e.hint === 'incompleto');
await assert.rejects(consegna('falso', id), e => e.hint === 'sessione');
const uno = (await consegna(token, id)).rows[0].r, due = (await consegna(token, id)).rows[0].r;
assert.ok(uno.consegnato_il); assert.deepEqual(uno, due);
l = await lavori(token);
assert.deepEqual(segni(l['/a.html:2026']), [false, true]);
await assert.rejects(db.query('select * from private.consegne_lavori'));
await db.exec('reset role');
assert.deepEqual(await impronta(), prima, 'risposte e versioni invariate');
assert.match((await db.query(`select pg_get_functiondef('public.verifiche_docente_apri(text,uuid)'::regprocedure) d`)).rows[0].d, /consegnato_il/);
await db.close();
console.log('Consegna verificata: permessi, soglia, voto già dato, ripetizione, risposte invariate.');
