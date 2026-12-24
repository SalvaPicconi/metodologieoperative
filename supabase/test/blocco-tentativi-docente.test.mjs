// Collaudo del blocco dei tentativi sulla password docente. Eseguire da supabase/test con Node.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const leggi = nome => readFileSync(new URL(nome, import.meta.url), 'utf8');
const db = await PGlite.create({ extensions: { pgcrypto } });
await db.exec(leggi('baseline.sql'));
const migrazione = leggi('../migrations/20261224120000_blocco_tentativi_docente.sql');
await db.exec(migrazione);
await db.exec(migrazione);
const da = ip => db.query("select set_config('request.headers', $1, false)", [JSON.stringify({ 'cf-connecting-ip': ip })]);
const accedi = async pw => (await db.query('select * from public.progress_docente_accesso($1)', [pw])).rows;
const GIUSTA = 'password-di-collaudo';

await da('10.0.0.1');
for (let i = 0; i < 10; i++) assert.equal((await accedi('sbagliata')).length, 0);
assert.equal((await db.query('select count(*)::int n from private.progress_docente_tentativi where not riuscito')).rows[0].n, 10);
await assert.rejects(accedi('sbagliata'), e => e.code === '42501' && /tentativi/.test(e.message));
await assert.rejects(accedi(GIUSTA), e => e.code === '42501');
await da('10.0.0.2');
const [ok] = await accedi(GIUSTA);
assert.equal(ok.token.length, 64);
assert.equal((await db.query('select private.progress_docente_sessione_ok($1) v', [ok.token])).rows[0].v, true);
await da('10.0.0.1');
await db.exec("update private.progress_docente_tentativi set avvenuto_il = now() - interval '16 minutes'");
assert.equal((await accedi(GIUSTA)).length, 1);
await db.query("select set_config('request.headers', '', false)");
assert.equal((await accedi(GIUSTA)).length, 1);
console.log('blocco tentativi docente: ok');
