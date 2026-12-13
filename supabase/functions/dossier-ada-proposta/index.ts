import { creaGestore } from "./proposta.ts";

Deno.serve(creaGestore(fetch, (nome) => Deno.env.get(nome)));
