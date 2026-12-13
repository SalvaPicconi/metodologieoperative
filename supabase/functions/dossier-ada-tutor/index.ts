import { creaTutor } from "./tutor.ts";

Deno.serve(creaTutor(fetch, (nome) => Deno.env.get(nome)));
