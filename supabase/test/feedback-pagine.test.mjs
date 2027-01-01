// Collaudo locale dei feedback anonimi su PGlite, con dati inventati.
// Uso:  cd supabase/test && npm install && node feedback-pagine.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const db = await PGlite.create({ extensions: { pgcrypto } });
const leggi = f => readFileSync(new URL(f, import.meta.url), 'utf8');
await db.exec(leggi('baseline.sql'));
await db.exec(leggi('../area-alunni.sql'));
await db.exec(leggi('../migrations/20270102120000_feedback_pagine.sql'));
const token = 'x'.repeat(40);
await db.query(`insert into private.progress_docente_sessioni (token_hash, scade_il)
    values (encode(extensions.digest($1, 'sha256'), 'hex'), now() + interval '1 hour')`, [token]);

const rete = ip => db.exec(`set request.headers = '{"x-forwarded-for":"${ip}"}'`);
const invia = (...a) => db.query('select public.feedback_invia($1,$2,$3::jsonb,$4,$5)', a);
const elenco = async t => (await db.query('select public.feedback_docente_elenco($1) v', [t])).rows[0].v;
await rete('10.0.0.1');
await db.exec('set role anon');
await invia('/metodologieoperative/terzo.html', 'no', '["errore","inventato","errore"]', '  ', ' Manca un link ');
await invia('/materiali/ai/definitivo percorso_ia_completo_6fasi.html', 'si', '[]', 'Chiara', null);
for (const sbagliato of [['/x.php', 'si'], ['/../a.html', 'si'], ['/a.html', 'boh'], [null, 'si'], ['/a.html', null]])
    await assert.rejects(invia(...sbagliato, '[]', null, null), { code: '22023' });
await assert.rejects(invia('/a.html', 'si', '{}', null, null), { code: '22023' });
await assert.rejects(invia('/a.html', 'si', '[]', 'x'.repeat(601), null), { code: '22023' });
for (const t of ['feedback_pagine', 'feedback_sale', 'feedback_conteggi'])
    await assert.rejects(db.query(`select * from private.${t}`), { code: '42501' });
await assert.rejects(elenco('y'.repeat(40)), { code: '42501' });
await assert.rejects(elenco(null), { code: '42501' });
await assert.rejects(db.query('select public.feedback_docente_visto($1,$2)', ['no', '/terzo.html']), { code: '42501' });

let pagine = await elenco(token);
assert.equal(pagine[0].pagina, '/terzo.html', 'prima la pagina più critica, senza il vecchio prefisso');
assert.deepEqual(pagine[0].voci[0].motivi, ['errore']);
assert.equal(pagine[0].voci[0].bene, null);
assert.equal(pagine[0].voci[0].male, 'Manca un link');
assert.deepEqual(Object.keys(pagine[0].voci[0]).sort(), ['bene', 'giorno', 'giudizio', 'id', 'male', 'motivi', 'visto']);
await db.query('select public.feedback_docente_visto($1,$2)', [token, '/terzo.html']);
pagine = await elenco(token);
assert.equal(pagine.find(p => p.pagina === '/terzo.html').nuovi, 0);
assert.equal(pagine.find(p => p.pagina !== '/terzo.html').nuovi, 1);
await assert.rejects(db.query('select public.feedback_docente_elimina($1,$2)', ['no', pagine[0].voci[0].id]), { code: '42501' });
await db.query('select public.feedback_docente_elimina($1,$2)', [token, pagine[0].voci[0].id]);
assert.equal((await elenco(token)).length, 1);

// Limite per connessione: 150 all'ora, senza bloccare le altre reti.
await db.exec('reset role'); await rete('10.0.0.2'); await db.exec('set role anon');
for (let i = 0; i < 150; i++) await invia('/quarto.html', 'si', '[]', null, null);
await assert.rejects(invia('/quarto.html', 'si', '[]', null, null), { code: '54000' });
await db.exec('reset role'); await rete('10.0.0.3'); await db.exec('set role anon');
await invia('/quarto.html', 'si', '[]', null, null);
// I conteggi dei giorni passati spariscono al primo invio; nessun indirizzo in chiaro.
await db.exec(`reset role; insert into private.feedback_conteggi values (current_date - 3, 1, 'vecchia', 1);
    insert into private.feedback_sale values (current_date - 3, 'vecchio'); set role anon;`);
await invia('/quarto.html', 'si', '[]', null, null);
await db.exec('reset role');
const c = (await db.query('select * from private.feedback_conteggi')).rows;
assert.ok(!c.some(r => r.impronta === 'vecchia' || r.impronta.includes('10.0.0')));
assert.equal((await db.query('select count(*)::int n from private.feedback_sale')).rows[0].n, 1);
console.log('✔ feedback sulle pagine: tutti i controlli superati');
