/* https://github.com/GuinalzID/ServiceProvider · FT-002 · RCF.md · MPL-2.0 */
import { build } from "esbuild";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
const publico = process.argv[2] === "--publico";
const sdk = resolve(process.argv[2] || "vendor/sdk");
const hashes = JSON.parse(readFileSync("config/sdk.json"));
const alias = {};
// Somente entradas ESM públicas, fixadas por conteúdo antes de empacotar.
const entradas = {
  "@jcempro/assinaturas": "index.js",
  "@jcempro/assinaturas/validacao": "validacao.js",
};
const externas = [...Object.keys(entradas), "jose"];
if (!publico) for (const [nome, arquivo] of Object.entries(entradas)) {
  const path = join(sdk, arquivo);
  if (
    createHash("sha256").update(readFileSync(path)).digest("hex") !==
    hashes[arquivo]
  )
    throw Error("SDK divergente");
  alias[nome] = path;
}
const pasta = publico ? "dist/publico" : "dist";
const r = await build({
  entryPoints: ["src/index.mjs"],
  outfile: pasta + "/guinalzid.mjs",
  write: false,
  external: publico ? externas : [],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  alias,
  metafile: true,
  legalComments: 'inline',
  banner: {
    js: "/* https://github.com/GuinalzID/ServiceProvider · franquia Livra.me e aviso Lucro de Bordo · MPL-2.0 https://mozilla.org/MPL/2.0/ · RCF.md */" +
      (publico ? "" : "\n/* Integração local com Assinaturas. Não redistribuir. */"),
  },
});
if (
  Object.keys(r.metafile.inputs).some((x) =>
    /\/(worker|admin|portal)\//.test(x),
  )
)
  throw Error("Módulo privado");
if (publico) {
  const permitidas = new Set(["index.mjs", "sessao.mjs", "aviso.mjs", "cadastro.mjs", "franquia.ts",
    "local.mjs", "painel.mjs", "marca.mjs", "publicacao.mjs"].map(nome => "src/" + nome));
  const imports = Object.values(r.metafile.outputs).flatMap(o => o.imports);
  if (Object.keys(r.metafile.inputs).some(p => !permitidas.has(p)) ||
      imports.some(i => !i.external || !externas.includes(i.path)) ||
      externas.some(p => !imports.some(i => i.path === p)))
    throw Error("Composição pública divergente");
}
if (r.outputFiles.length !== 1) throw Error("Saída inesperada");
mkdirSync(pasta, { recursive: true });
writeFileSync(r.outputFiles[0].path, r.outputFiles[0].contents);

if (publico) {
  const mit = readFileSync("node_modules/jose/LICENSE.md", "utf8").replaceAll("\r\n", "\n");
  const identidade = await build({
    entryPoints: ["src/identidade.mjs"],
    outfile: pasta + "/guinalzid-identidade.mjs",
    write: false,
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    metafile: true,
    legalComments: "inline",
    banner: {
      js: "/*! https://github.com/GuinalzID/ServiceProvider · MPL-2.0 https://mozilla.org/MPL/2.0/\n" +
        "jose 6.3.1\n" + mit + "*/",
    },
  });
  const fontes = ["src/identidade.mjs", "src/sessao.mjs", "src/cadastro.mjs"];
  const [saida] = Object.values(identidade.metafile.outputs);
  if (identidade.outputFiles.length !== 1 || saida.imports.length ||
      saida.exports.join() !== "iniciar" ||
      Object.keys(identidade.metafile.inputs).some(p =>
        !fontes.includes(p) && !p.startsWith("node_modules/jose/dist/webapi/")))
    throw Error("Composição de identidade divergente");
  const [esm] = identidade.outputFiles;
  writeFileSync(esm.path, esm.contents);
}
