const origini = new Set([
  "https://www.metodologieoperativessas.it",
  "https://metodologieoperativessas.it",
]);

export function creaTutor(richiesta: typeof fetch, ambiente: (nome: string) => string | undefined) {
  return async (req: Request): Promise<Response> => {
    const origine = req.headers.get("origin") ?? "";
    if (origine && !origini.has(origine)) return new Response(null, { status: 403 });
    const headers = {
      ...(origine ? { "Access-Control-Allow-Origin": origine } : {}),
      "Access-Control-Allow-Headers": "authorization, apikey, content-type",
      "Access-Control-Allow-Methods": "OPTIONS, POST",
      "Cache-Control": "no-store",
      "Vary": "Origin",
    };
    const json = (contenuto: unknown, status = 200) => Response.json(contenuto, { status, headers });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return json({}, 405);

    let token: unknown;
    try {
      if (Number(req.headers.get("content-length")) > 13000) return json({}, 400);
      const corpo = await req.text();
      token = corpo.length <= 13000 ? JSON.parse(corpo)?.p_token : null;
    } catch {
      return json({}, 400);
    }
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return json({}, 401);

    const base = ambiente("SUPABASE_URL");
    const servizio = ambiente("SUPABASE_SERVICE_ROLE_KEY");
    if (!base || !servizio) return json({}, 503);

    try {
      const accesso = await richiesta(base + "/rest/v1/rpc/dossier_ada_tutor_autorizza", {
        method: "POST",
        headers: { apikey: servizio, Authorization: "Bearer " + servizio, "Content-Type": "application/json" },
        body: JSON.stringify({ p_token: token }),
        signal: AbortSignal.timeout(6000),
      });
      if ([401, 403].includes(accesso.status)) return json({}, 401);
      if (!accesso.ok) return json({}, 502);
      const autorizzazione = await accesso.json();
      if (autorizzazione === "limite") return json({ hint: "limite" }, 429);
      if (autorizzazione !== "ok") return json({}, 403);
      return json({});
    } catch {
      return json({}, 502);
    }
  };
}
