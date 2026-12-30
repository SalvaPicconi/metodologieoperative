// Collaudo locale della migrazione «gioco di benvenuto visto» su PGlite, con dati inventati.
// Uso:  cd supabase/test && npm install && node gioco-benvenuto.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = await PGlite.create();
const [A, B] = ['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'];
// Solo ciò che la migrazione usa: ruoli, profili e controllo della sessione (qui il token è il profilo).
await db.exec(`create role anon; create role authenticated; create schema private;
create table private.alunni_profili (id uuid primary key);
create function private.alunni_sessione(p_token text) returns uuid language plpgsql as $$
begin return p_token::uuid; end; $$;
insert into private.alunni_profili values ('${A}'), ('${B}');
grant usage on schema public to anon;`);
await db.exec(readFileSync(new URL('../migrations/20261230120000_gioco_benvenuto_visto.sql', import.meta.url), 'utf8'));

await db.exec('set role anon');
const visto = async (token, segna) => (await db.query(
    'select public.alunni_gioco_visto($1, $2, $3) v', [token, 'compiti-vacanze-2026', segna])).rows[0].v;
assert.equal(await visto(A, false), false);
assert.equal(await visto(A, true), false, 'primo ingresso: il gioco compare');
assert.equal(await visto(A, true), true, 'ingressi successivi: non compare');
assert.equal(await visto(B, false), false, 'un altro alunno lo vede ancora');
await assert.rejects(db.query('select * from private.alunni_gioco'), 'la tabella non è leggibile');
console.log('✔ gioco di benvenuto: 5 controlli superati');
