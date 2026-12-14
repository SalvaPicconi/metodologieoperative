// lezione.ts è un modulo privato del rilascio Supabase. Non copiarlo nel sito statico.
import lezione from "./lezione.ts";

const origini = new Set(["https://www.metodologieoperativessas.it", "https://metodologieoperativessas.it"]);
const istruzioni = {
  docente: 'Aprite la <strong>scheda studente</strong> da «I miei lavori». Seguite il numero della slide. Nei riquadri azzurri prendete appunti. In quelli gialli svolgete gli esercizi.',
  studente: 'Segui il numero della slide sulla LIM. Prendi appunti nei riquadri azzurri e svolgi gli esercizi in quelli gialli. Per annotare altro, apri «I miei appunti». Il docente può leggere la scheda salvata.'
};

Deno.serve(async (req: Request) => {
  const origine = req.headers.get("origin");
  if (origine && !origini.has(origine)) return new Response(null, {status:403});
  const headers = {
    ...(origine ? {"Access-Control-Allow-Origin": origine} : {}),
    "Access-Control-Allow-Methods": "OPTIONS, POST",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Cache-Control": "private, no-store",
    "Vary": "Origin"
  };
  const json = (body: unknown, status = 200) => Response.json(body, {status, headers});
  const negato = () => json({code:"42501", hint:"sessione", message:"Accedi di nuovo per aprire la lezione."}, 401);
  const indisponibile = () => json({message:"Lezione temporaneamente non disponibile. Riprova."}, 503);
  if (req.method === "OPTIONS") return new Response(null, {status:204, headers});
  if (req.method !== "POST") return json({message:"Metodo non consentito."}, 405);
  if (Number(req.headers.get("content-length")) > 1024) return negato();
  const dati = await req.json().catch(() => null);
  const token = dati?.p_token, vista = dati?.vista;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token) ||
      (vista !== "docente" && vista !== "studente")) return negato();

  // Le sessioni sono distinte. La richiesta specifica la vista, il database verifica il ruolo.
  const docente = vista === "docente";
  const rpc = docente ? "alunni_docente_stato" : "alunni_profilo";
  const base = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!base || !anon) return indisponibile();
  try {
    const verifica = await fetch(base + "/rest/v1/rpc/" + rpc, {
      method:"POST", headers:{apikey:anon, Authorization:"Bearer " + anon, "Content-Type":"application/json"},
      body: JSON.stringify({p_token:token}), signal:AbortSignal.timeout(8000)
    });
    if ([401,403].includes(verifica.status)) return negato();
    if (!verifica.ok) return indisponibile();
    const profilo = await verifica.json();
    if (docente ? !Array.isArray(profilo?.pagine) : profilo?.iscritto !== true) return negato();
    const html = lezione.replace('{{versione}}', docente ? 'Guida docente alla LIM' : 'Scheda studente')
      .replace('{{istruzioni}}', docente ? istruzioni.docente : istruzioni.studente);
    return json({vista, html});
  } catch {
    return indisponibile();
  }
});
