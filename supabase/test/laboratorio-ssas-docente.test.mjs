// Collaudo locale della lettura docente della «Strada delle competenze» (laboratorio_ssas_docente) su PGlite.
// Nessun collegamento al progetto remoto: dati tutti inventati.
// Uso:  cd supabase/test && npm install && node laboratorio-ssas-docente.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const qui = dirname(fileURLToPath(import.meta.url));
const leggi = (...p) => readFileSync(join(qui, ...p), 'utf8');
const db = await PGlite.create({ extensions: { pgcrypto } });
let falliti = 0;
function prova(nome, ok, evidenza = '') {
    if (!ok) falliti++;
    console.log(`${ok ? '✔' : '✘'} ${nome}${evidenza ? ` — ${evidenza}` : ''}`);
}
async function rpc(nome, args = {}) {
    const chiavi = Object.keys(args);
    const q = `select public.${nome}(${chiavi.map((k, i) => `${k} => $${i + 1}`).join(', ')}) r`;
    const valori = chiavi.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    await db.exec(`set request.headers = '{"x-forwarded-for":"10.0.0.1"}'`);
    await db.exec('set role anon');
    try { return { ok: true, r: (await db.query(q, valori)).rows[0].r }; }
    catch (e) { return { ok: false, code: e.code, message: e.message, hint: e.hint }; }
    finally { await db.exec('reset role'); }
}

await db.exec(leggi('baseline.sql'));
await db.exec(`set test.ora = '2026-12-09 10:00:00+01'`);
await db.exec(`create or replace function private.progress_school_year(p_at timestamptz)
returns integer language sql stable set search_path to '' as $$
  select extract(year from (coalesce(nullif(current_setting('test.ora', true), '')::timestamptz, p_at)
                 at time zone 'Europe/Rome') - interval '8 months')::integer; $$;`);
await db.exec(`insert into public.progress (class_code, student_code, page_path, data, updated_at, school_year) values
 ('5SA','alfa','/laboratorio.html','{"x":1}','2026-12-01 09:00+01',2026),
 ('5SA','beta','/laboratorio.html','{"x":1}','2026-12-01 09:00+01',2026),
 ('5SA','gamma','/laboratorio.html','{"x":1}','2026-12-01 09:00+01',2026),
 ('5SB','delta','/laboratorio.html','{"x":1}','2026-12-01 09:00+01',2026),
 ('3SB','epsilon','/laboratorio.html','{"x":1}','2026-12-01 09:00+01',2026);`);
await db.exec(leggi('..', 'area-alunni.sql'));
await db.exec(leggi('..', 'migrations', '20261201154741_laboratorio_ssas_gruppi.sql'));
await db.exec(leggi('..', 'migrations', '20261202094310_laboratorio_ssas_montagna.sql'));
await db.exec(leggi('..', 'migrations', '20261209090000_laboratorio_ssas_docente.sql'));
prova('Le migrazioni si applicano', true);

const tokenAlunno = async (classe, codice) => (await db.query('select * from public.alunni_accesso($1, $2)', [classe, codice])).rows[0].token;
const alfa = await tokenAlunno('5SA', 'alfa');
const beta = await tokenAlunno('5SA', 'beta');
const delta = await tokenAlunno('5SB', 'delta');
prova('Gli alunni di prova entrano', Boolean(alfa && beta && delta));

// Lavoro degli alunni con le funzioni che usa la pagina.
const scheda = { nome: 'I Primi', compagni: 'Anna, Luca', sintesi: 'Accogliere chi arriva', conoscenze: ['K1', 'K2'], competenze: ['C2', 'C3'] };
let s = await rpc('laboratorio_ssas_salva', { p_token: alfa, p_tappa: 1, p_dati: scheda, p_versione: 0 });
await rpc('laboratorio_ssas_tappa_pronta', { p_token: alfa, p_tappa: 1, p_versione: s.r.versione });
await rpc('laboratorio_ssas_salva', { p_token: alfa, p_tappa: 1, p_dati: { ...scheda, sintesi: 'Accogliere e ascoltare' }, p_versione: s.r.versione });
await rpc('laboratorio_ssas_salva', { p_token: beta, p_tappa: 5, p_dati: { ...scheda, nome: 'Équipe', sintesi: '' }, p_versione: 0 });
await rpc('laboratorio_ssas_ramo', { p_token: alfa, p_tappa: 2, p_testo: 'Ho imparato ad ascoltare', p_simbolo: 'foglia', p_versione: 0 });
const rb = await rpc('laboratorio_ssas_ramo', { p_token: beta, p_tappa: 4, p_testo: null, p_simbolo: 'stella', p_versione: 0 });
await rpc('laboratorio_ssas_ramo', { p_token: beta, p_tappa: null, p_testo: null, p_simbolo: null, p_versione: rb.r.versione });
await rpc('laboratorio_ssas_ramo', { p_token: delta, p_tappa: 3, p_testo: 'Altra classe', p_simbolo: null, p_versione: 0 });

const tok = (await db.query("select * from public.progress_docente_accesso('password-di-collaudo')")).rows[0].token;

let r = await rpc('laboratorio_ssas_docente', { p_token: 'x'.repeat(64), p_school_year: 2026, p_sigla: '5SA' });
prova('Senza sessione docente: rifiuto', !r.ok && r.code === '42501');
r = await rpc('laboratorio_ssas_docente', { p_token: alfa, p_school_year: 2026, p_sigla: '5SA' });
prova('Il token di un alunno non basta', !r.ok && r.code === '42501');

r = await rpc('laboratorio_ssas_docente', { p_token: tok, p_school_year: 2026, p_sigla: '5 sa' });
prova('Il docente legge la 5SA (sigla scritta in modo libero)', r.ok, r.message);
const d = r.r;
const g1 = d.gruppi.find(g => g.tappa === 1);
const g5 = d.gruppi.find(g => g.tappa === 5);
prova('Due schede di gruppo, in ordine di tappa', d.gruppi.map(g => g.tappa).join() === '1,5');
prova('Scheda 1: referente, bozza attuale e montagna', g1.referente === 'ALFA' && g1.dati.sintesi === 'Accogliere e ascoltare'
    && g1.montagna?.sintesi === 'Accogliere chi arriva' && g1.versione === 2, JSON.stringify(g1.montagna));
prova('Scheda 1: modifiche successive segnalate come non allineate', g1.allineato === false);
prova('Scheda 5: solo bozza, non sulla montagna', g5.montagna === null && g5.allineato === false && g5.referente === 'BETA');
prova('Rami con il codice di chi li ha scritti', d.rami.some(x => x.codice === 'ALFA' && x.tappa === 2 && x.testo === 'Ho imparato ad ascoltare' && x.simbolo === 'foglia'));
prova('Il ramo ritirato compare senza contenuto', d.rami.some(x => x.codice === 'BETA' && x.tappa === null && x.testo === null && x.simbolo === null));
prova('Niente dati di altre classi', !JSON.stringify(d).includes('Altra classe') && !d.alunni.includes('DELTA'));
prova('Elenco degli iscritti della classe', d.alunni.join() === 'ALFA,BETA,GAMMA', d.alunni.join());

r = await rpc('laboratorio_ssas_docente', { p_token: tok, p_school_year: 2026, p_sigla: '5SB' });
prova('La 5SB vede solo il suo ramo', r.ok && r.r.rami.length === 1 && r.r.gruppi.length === 0 && r.r.rami[0].codice === 'DELTA');
r = await rpc('laboratorio_ssas_docente', { p_token: tok, p_school_year: 2026, p_sigla: '5ZZ' });
prova('Classe inesistente: elenchi vuoti', r.ok && r.r.gruppi.length === 0 && r.r.rami.length === 0 && r.r.alunni.length === 0);
r = await rpc('laboratorio_ssas_docente', { p_token: tok, p_school_year: 2025, p_sigla: '5SA' });
prova('Anno precedente: niente dati di quest’anno', r.ok && r.r.rami.length === 0);

const montagna = await rpc('laboratorio_ssas_montagna', { p_token: alfa });
prova('La montagna degli alunni resta anonima come prima', montagna.ok && !JSON.stringify(montagna.r).includes('ALFA') && montagna.r.rami.length === 1);

console.log(falliti ? `\n${falliti} prove fallite` : '\nTutte le prove superate');
process.exit(falliti ? 1 : 0);
