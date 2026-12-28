/* https://github.com/GuinalzID/ServiceProvider · FT-002 · RCF.md · licença pendente */
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
const sdk = resolve(process.argv[2] || "vendor/sdk");
const hashes = JSON.parse(readFileSync("config/sdk.json"));
const alias = {};
// Somente entradas ESM públicas, fixadas por conteúdo antes de empacotar.
for (const [nome, arquivo] of Object.entries({
  "@jcempro/assinaturas": "index.js",
  "@jcempro/assinaturas/validacao": "validacao.js",
})) {
  const path = join(sdk, arquivo);
  if (
    createHash("sha256").update(readFileSync(path)).digest("hex") !==
    hashes[arquivo]
  )
    throw Error("SDK divergente");
  alias[nome] = path;
}
const r = await build({
  entryPoints: ["src/index.mjs"],
  outfile: "dist/guinalzid.mjs",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  alias,
  metafile: true,
  legalComments: 'inline',
  banner: {
    js: "/* GuinalzID/ServiceProvider · franquia Livra.me e aviso Lucro de Bordo MPL-2.0 https://mozilla.org/MPL/2.0/ · Assinaturas v1 · RCF.md · licença pendente */",
  },
});
if (
  Object.keys(r.metafile.inputs).some((x) =>
    /\/(worker|admin|portal)\//.test(x),
  )
)
  throw Error("Módulo privado");
