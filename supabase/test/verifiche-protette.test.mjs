// Collaudo delle verifiche protette. Eseguire da supabase/test con Node. Solo dati inventati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const leggi = nome => readFileSync(new URL(nome, import.meta.url), 'utf8');
const db = await PGlite.create({ extensions: { pgcrypto } });
const PAG = '/materiali/terzo/verifica_sommativa_q1.html';
const K = 'ab'.repeat(32);
await db.exec(leggi('baseline.sql'));
await db.query(`insert into public.progress (class_code, student_code, page_path, data, school_year) values
  ('3sb','provaa',$1,'{"vt_44":"a"}',private.progress_school_year(now())),
  ('3sb','provab',$1,'{"vt_44":"b"}',private.progress_school_year(now()))`, [PAG]);
await db.exec(leggi('../area-alunni.sql'));
await db.exec(leggi('../verifiche-correzione.sql'));
const migrazione = leggi('../migrations/20261224150000_verifiche_protette.sql');
await db.exec(migrazione);
await db.exec(migrazione);
await db.query('insert into private.verifiche_protette(page_path,titolo,chiave) values ($1,$2,$3)', [PAG, 'Terzo', K]);

const ip = a => db.query("select set_config('request.headers',$1,false)", [JSON.stringify({ 'cf-connecting-ip': a })]);
async function anon(q, p) {
    await db.exec('set role anon');
    try { return (await db.query(q, p)).rows; } finally { await db.exec('reset role'); }
}
const apri = async (pw = null, doc = null, al = null, cod = null, pag = PAG) =>
    (await anon('select * from public.verifica_apri($1,$2,$3,$4,$5)', [pag, pw, doc, al, cod]))[0];
const esito = async (...a) => { const r = await apri(...a); assert.equal(r.chiave, r.esito === 'ok' ? K : null); return r.esito; };

await ip('10.0.0.1');
await assert.rejects(anon('select * from private.verifiche_protette'), e => e.code === '42501');
assert.equal(await esito('qualsiasi'), 'chiusa');
assert.equal(await esito(null, null, null, null, '/altra.html'), 'non_trovata');
await assert.rejects(anon("select * from public.docente_verifiche_protette('falso')"), e => e.code === '42501');
await assert.rejects(anon("select public.docente_verifica_password('falso',$1,'nuova-prova')", [PAG]), e => e.code === '42501');

const [{ token }] = await anon("select * from public.progress_docente_accesso('password-di-collaudo')");
assert.equal(await esito(null, token), 'ok');
await assert.rejects(anon('select public.docente_verifica_password($1,$2,$3)', [token, PAG, 'corta']), e => e.code === '22023');
await anon('select public.docente_verifica_password($1,$2,$3)', [token, PAG, 'Nuova-Prova ']);
assert.equal((await anon('select * from public.docente_verifiche_protette($1)', [token]))[0].aperta, true);
assert.equal(await esito(), 'password');
assert.equal(await esito('sbagliata'), 'errata');
assert.equal(await esito(' nuova-prova'), 'ok');

// Alunni: la chiave arriva senza password solo a chi ha già la correzione.
const entra = async c => (await anon("select * from public.alunni_accesso('3SB',$1)", [c]))[0].token;
await db.exec("update private.alunni_config set ingresso_attivo = true");
const [ta, tb] = [await entra('provaa'), await entra('provab')];
assert.ok(ta && tb);
assert.equal(await esito(null, null, ta, 'provaa'), 'password');
await db.exec(`insert into private.verifiche_correzioni(progress_id, bozza, pubblicata)
  select id,'{}','{"voto":"8"}' from public.progress where student_code='provaa'`);
assert.equal(await esito(null, null, ta), 'ok');
assert.equal(await esito(null, null, null, 'provaa'), 'ok');
assert.equal(await esito(null, null, tb, 'provab'), 'password');
assert.equal(await esito(null, 'x'.repeat(64), 'y'.repeat(64), 'nessuno'), 'password');

for (let i = 0; i < 59; i++) await esito('sbagliata');
assert.equal(await esito('nuova-prova'), 'troppi_tentativi');
assert.equal(await esito(null, token), 'ok');
await ip('10.0.0.2');
assert.equal(await esito('nuova-prova'), 'ok');
await anon('select public.docente_verifica_password($1,$2,null)', [token, PAG]);
assert.equal(await esito('nuova-prova'), 'chiusa');
assert.equal(await esito(null, null, ta), 'ok');
console.log('verifiche protette: ok');
