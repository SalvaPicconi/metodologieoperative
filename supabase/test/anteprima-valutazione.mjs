// Anteprima locale della valutazione ponderata (18/12/2026): sito + PostgREST minimo su PGlite con le
// migrazioni vere e soli dati inventati. Nessun collegamento al progetto Supabase remoto.
// Uso:  cd supabase/test && node anteprima-valutazione.mjs   (porta 8422, oppure PORT=...)
// Poi aprire http://localhost:8422/__api-locale e accedere all'Area docente con «password-di-collaudo».
import { createServer } from 'node:http';
import { readFileSync, statSync, createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, extname, sep } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const qui = dirname(fileURLToPath(import.meta.url));
const radice = normalize(join(qui, '..', '..'));
const PORT = Number(process.env.PORT || 8422);
const leggi = f => readFileSync(join(qui, '..', f), 'utf8');

const db = await PGlite.create({ extensions: { pgcrypto } });
await db.exec(readFileSync(join(qui, 'baseline.sql'), 'utf8'));

// ---- Dati inventati: seconda 2SB, tre alunni ----
const P = {
    gls: '/materiali/biennio/gruppi_lavoro_sociale_autoapprendimento.html',
    welfare: '/materiali/biennio/welfare-4-fasi-COMPLETO.html',
    verifica: '/materiali/biennio/verifica_sommativa_q1.html',
    stroop: '/materiali/compresenza/test-stroop.html'
};
await db.exec(`insert into public.progress (class_code, student_code, page_path, data, updated_at, school_year) values
  ('2sb','rossim','${P.gls}','{"gls_voto_tappe":"8,5","gls_t11_primo":"3/3","gls_fase1_gruppo":"Un gruppo è un insieme di persone che interagiscono."}','2026-11-20 10:00+01',2026),
  ('2sb','bianchil','${P.gls}','{"gls_voto_tappe":"6,5 (provvisorio: 7 micro-tappe su 10)","gls_fase1_gruppo":"Persone insieme."}','2026-11-21 10:00+01',2026),
  ('2sb','rossim','${P.welfare}','{"risposta":"Il welfare protegge i cittadini."}','2026-10-30 10:00+01',2026),
  ('2sb','bianchil','${P.welfare}','{"risposta":"Aiuta le persone."}','2026-10-31 10:00+01',2026),
  ('2sb','verdia','${P.welfare}','{"risposta":"Servizi pubblici."}','2026-11-02 10:00+01',2026),
  ('2sb','rossim','${P.verifica}','{"vt_1":"risposta"}','2026-12-12 10:00+01',2026),
  ('2sb','bianchil','${P.verifica}','{"vt_1":"risposta"}','2026-12-12 10:05+01',2026),
  ('2sb','verdia','${P.verifica}','{"vt_1":"risposta"}','2026-12-12 10:06+01',2026),
  ('2sb','rossim','${P.stroop}','{}','2027-02-10 10:00+01',2026)`);
for (const f of ['area-alunni.sql', 'verifiche-correzione.sql', 'compiti-correzione.sql', 'verifica-operatore-terza.sql',
                 'verifica-operatore-terza-cartacea.sql', 'verifica-operatore-terza-interattiva.sql',
                 'verifica-operatore-terza-chiave-docente.sql', 'verifica-operatore-terza-commenti-docente.sql',
                 'verifica-operatore-terza-restituzione.sql', 'docente-riepilogo-valutazioni.sql',
                 'migrations/20261218150000_valutazione_ponderata.sql']) {
    try { await db.exec(leggi(f)); } catch (e) { console.warn('salto', f, e.message); }
}
await db.exec(`insert into private.verifiche_elenco (page_path, chiave, titolo, tipo) values
    ('${P.gls}','compito-gruppi-lavoro-sociale-autoappren','Il gruppo e l''auto mutuo aiuto','compito'),
    ('${P.verifica}','sommativa-biennio','Verifica sommativa biennio','verifica'),
    ('${P.stroop}','compito-test-stroop','Test di Stroop','compito')
  on conflict do nothing;
  insert into private.verifiche_correzioni (progress_id, bozza, pubblicata)
  select id, j, j from public.progress p, lateral (select case
      when page_path = '${P.welfare}' and student_code = 'rossim' then '{"tipo":"compito","voto":"7"}'
      when page_path = '${P.welfare}' and student_code = 'bianchil' then '{"tipo":"compito","voto":"6"}'
      when page_path = '${P.welfare}' and student_code = 'verdia' then '{"tipo":"compito","voto":"8,5"}'
      when page_path = '${P.verifica}' and student_code = 'rossim' then '{"voto":"8"}'
      when page_path = '${P.verifica}' and student_code = 'bianchil' then '{"voto":"5,5"}'
      when page_path = '${P.verifica}' and student_code = 'verdia' then '{"voto":"9"}'
      when page_path = '${P.stroop}' then '{"tipo":"compito","voto":"9"}'
    end::jsonb j) x where j is not null;
  insert into private.alunni_classi (school_year, sigla) values (2026, '2SB') on conflict do nothing;
  insert into private.valutazioni_laboratorio (school_year, classe, codice, attivita, titolo, peso, competenze, data, voto, punteggi)
  values (2026,'2SB','ROSSIM','uda:secondo:9','Prova esperta · Condurre un cerchio di auto mutuo aiuto',3,'{C2}','2026-12-15',9,'{5,4,5,4,5}'),
         (2026,'2SB','BIANCHIL','uda:secondo:9','Prova esperta · Condurre un cerchio di auto mutuo aiuto',3,'{C2}','2026-12-15',7,'{4,3,4,3,4}'),
         (2026,'2SB','VERDIA','uda:secondo:9','Prova esperta · Condurre un cerchio di auto mutuo aiuto',3,'{C2}','2026-12-15',8,'{4,4,4,4,4}');`);
await db.exec(`select private.alunni_unifica(2026)`).catch(e => console.warn('unifica', e.message));

// ---- PostgREST minimo ---------------------------------------------------------------------------
const firme = new Map();
async function firma(nome) {
    if (firme.has(nome)) return firme.get(nome);
    const r = await db.query(`select pg_get_function_identity_arguments(p.oid) a, p.proretset s, p.prorettype::regtype::text t
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [nome]);
    if (r.rows.length !== 1) return null;
    const args = r.rows[0].a ? r.rows[0].a.split(', ').map(s => {
        const [n, ...t] = s.split(' ');
        return { n, t: t.join(' ').replace(/ DEFAULT .*/, '') };
    }) : [];
    const f = { args, setof: r.rows[0].s, void: r.rows[0].t === 'void' };
    firme.set(nome, f);
    return f;
}

let coda = Promise.resolve();
const inSerie = fn => (coda = coda.then(fn, fn));

async function rpc(nome, corpo, ip) {
    const f = await firma(nome);
    if (!f) return [404, { code: 'PGRST202', message: `funzione ${nome} non trovata` }];
    const ignoti = Object.keys(corpo).filter(k => !f.args.some(a => a.n === k));
    if (ignoti.length) return [404, { code: 'PGRST202', message: `argomenti non previsti: ${ignoti.join(', ')}` }];
    const usati = f.args.filter(a => Object.hasOwn(corpo, a.n));
    const valori = usati.map(a => {
        const v = corpo[a.n];
        return v !== null && typeof v === 'object' ? JSON.stringify(v) : v;
    });
    const chiamata = `public.${nome}(${usati.map((a, i) => `${a.n} => $${i + 1}::${a.t}`).join(', ')})`;
    return inSerie(async () => {
        await db.exec(`set request.headers = '${JSON.stringify({ 'x-forwarded-for': ip }).replace(/'/g, "''")}'`);
        await db.exec('set role anon');
        try {
            if (f.setof) return [200, (await db.query(`select * from ${chiamata}`, valori)).rows];
            const r = await db.query(`select ${chiamata} as v`, valori);
            return f.void ? [204, null] : [200, r.rows[0].v];
        } catch (e) {
            const stato = e.code === '42501' ? 403 : e.code === '28P01' ? 401 : 400;
            return [stato, { code: e.code, message: e.message, hint: e.hint || null, details: null }];
        } finally {
            await db.exec('reset role');
        }
    });
}

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.mp4': 'video/mp4' };

createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'apikey, authorization, content-type, prefer');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (url.pathname === '/__api-locale') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(
            `<!doctype html><meta charset="utf-8"><title>Anteprima locale</title><script>localStorage.setItem('mo:api-locale', location.origin);location.replace('/index.html');</script>`);
        return;
    }
    const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
    if (m && req.method === 'POST') {
        let testo = '';
        for await (const pezzo of req) testo += pezzo;
        let corpo = {};
        try { corpo = testo ? JSON.parse(testo) : {}; } catch { res.writeHead(400).end(); return; }
        const [stato, dati] = await rpc(m[1], corpo, req.socket.remoteAddress || '127.0.0.1');
        res.writeHead(stato, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(dati === null ? '' : JSON.stringify(dati));
        return;
    }
    let percorso = decodeURIComponent(url.pathname);
    if (percorso.endsWith('/')) percorso += 'index.html';
    const file = normalize(join(radice, percorso));
    if (!file.startsWith(radice + sep) || /[\\/](\.git|node_modules|supabase|scripts|\.claude)([\\/]|$)/.test(file.slice(radice.length))) {
        res.writeHead(404).end(); return;
    }
    try {
        if (!statSync(file).isFile()) throw new Error();
        res.writeHead(200, { 'Content-Type': TIPI[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end('Non trovato'); }
}).listen(PORT, () => {
    console.log(`Anteprima locale su http://localhost:${PORT}/__api-locale (password docente di collaudo: password-di-collaudo)`);
    console.log('Alunni inventati: classe 2sb, codici rossim, bianchil, verdia.');
});
