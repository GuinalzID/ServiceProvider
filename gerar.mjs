// GuinalzID · FT-002 · compilar cadastro de teste para o consumidor
import { readFileSync } from "node:fs";
import { cadastro } from "./src/cadastro.mjs";
const entrada = JSON.parse(readFileSync(process.argv[2], "utf8"));
entrada.chaves = JSON.parse(readFileSync(process.argv[3], "utf8"));
const perfil = process.argv[4] ?? "publica";
if (!["publica", "conta", "preflight"].includes(perfil))
  throw Error("Perfil inválido");
console.log(JSON.stringify(cadastro(entrada)[perfil], null, 2));
