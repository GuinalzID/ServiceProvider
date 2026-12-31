// GuinalzID/ServiceProvider · MPL-2.0 · RCF.md · FT-002
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { exportJWK, generateKeyPair } from "jose";
import hooks from "../.ia.rules/hooks/release.js";

import pkg from "../package.json" with { type: "json" };
const compilar = () => {
  execFileSync(process.execPath, ["build.mjs", "--publico"]);
  return readFileSync("dist/publico/guinalzid.mjs", "utf8");
};

test("ESM reproduzível preserva os três imports externos, licença e autoria", () => {
  const esm = compilar();
  const identidade = readFileSync("dist/publico/guinalzid-identidade.mjs", "utf8");
  assert.equal(compilar(), esm);
  assert.equal(readFileSync("dist/publico/guinalzid-identidade.mjs", "utf8"), identidade);
  assert.match(identidade, /MPL-2\.0/);
  assert.match(identidade, /The MIT License[\s\S]+Filip Skokan/);
  assert.doesNotMatch(identidade, /^import |@jcempro|workers\.dev|homologacao\/|consultarDireitos|criarCliente/m);
  assert.match(esm, /MPL-2\.0/);
  assert.match(esm, /Livra\.me e aviso Lucro de Bordo/);
  assert.doesNotMatch(esm, /Integração local|node_modules\/|vendor\/|sourceMappingURL|workers\.dev|homologacao\//);
  const imports = Array.from(esm.matchAll(/^import .* from "([^"]+)"/gm), m => m[1]);
  assert.deepEqual(new Set(imports), new Set(["jose", "@jcempro/assinaturas", "@jcempro/assinaturas/validacao"]));
  assert.deepEqual(pkg.exports, {
    ".": "./dist/publico/guinalzid.mjs",
    "./identidade": "./dist/publico/guinalzid-identidade.mjs",
  });
  assert.deepEqual(pkg.files, ["dist/publico/guinalzid.mjs", "dist/publico/guinalzid-identidade.mjs", "config/sdk.json"]);
  assert.deepEqual(pkg.agentsGovernance.release.assets, [
    { name: "guinalzid.mjs", source: pkg.exports["."].slice(2) },
    { name: "guinalzid-identidade.mjs", source: pkg.exports["./identidade"].slice(2) },
    { name: "LICENSE", source: "LICENSE" },
    { name: "sdk.json", source: "config/sdk.json" },
  ]);
});

// A CI pública não recebe o SDK privado. Só a fábrica local pode ser usada
// nesta prova. Qualquer leitura de credencial, direito ou rede deve falhar.
async function importarAberto() {
  compilar();
  const externos = new Map([
    ["@jcempro/assinaturas", "export const criarCliente = () => Object.freeze({encerrar(){}}); export function permite(){throw Error('direitos')}"],
    ["@jcempro/assinaturas/validacao", "export function lerCorpo(){throw Error('rede')}"],
  ]);
  const registro = registerHooks({
    resolve(nome, contexto, proximo) {
      if (!externos.has(nome)) return proximo(nome, contexto);
      return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(externos.get(nome)) };
    },
  });
  try {
    return await import("../dist/publico/guinalzid.mjs");
  } finally {
    registro.deregister();
  }
}

test("ESM aberto respeita as capacidades dos dois prestadores sem consultar o gestor", async t => {
  const rede = t.mock.method(globalThis, "fetch", () => assert.fail("rede indevida"));
  const { cadastro, iniciar } = await importarAberto();
  const identidade = await import("../dist/publico/guinalzid-identidade.mjs");
  assert.deepEqual(Object.keys(identidade), ["iniciar"]);
  const { publicKey } = await generateKeyPair("RS256");
  const chaves = { keys: [{ ...await exportJWK(publicKey), kid: "ensaio" }] };
  const base = "https://id.guinalz.com";
  const retornos = { livrame: "https://www.livra.me/", lucrodebordo: "https://lucrodebordo.jcem.pro/" };
  for (const [produto, retorno] of Object.entries(retornos)) {
    const destino = base + "/assinaturas?produto=" + produto;
    const dados = {
      produto, cliente: produto, nome: produto, retorno, marca: retorno + "marca.svg",
      ambiente: "producao", emissor: base, api: base, portal: base, recursos: {},
      chaves, idps: ["google"], indicacoes: false,
    };
    for (const modalidades of [
      ["assinatura"], ["gratuito", "apoio"], ["gratuito"], ["apoio"],
      ["gratuito", "assinatura"], ["assinatura", "apoio"], ["apoio", "assinatura", "gratuito"],
    ]) {
      for (const franquia of [undefined, false, true]) {
        const perfil = { ...dados, modalidades, ...(franquia === undefined ? {} : { franquia }) };
        const { publica } = cadastro(perfil);
        assert.equal(publica.franquia, franquia ?? false);
        assert.deepEqual(publica.modalidades, modalidades);
        const sp = iniciar(publica, null);
        assert.equal(sp.requisitarDireitos, undefined);
        if (franquia) assert.throws(() => identidade.iniciar(publica, null));
        else {
          const sessao = identidade.iniciar(publica, null);
          for (const metodo of ["executar", "direitos", "franquia", "consultarIndicacoes"])
            assert.equal(sessao[metodo], undefined);
          if (modalidades.includes("assinatura")) assert.equal(sessao.abrirPortal(), destino);
          else assert.throws(() => sessao.abrirPortal());
          await assert.rejects(sessao.requisitarDireitos({ requisicao: crypto.randomUUID() }));
        }
        if (modalidades.includes("assinatura")) assert.equal(sp.abrirPortal(), destino);
        else assert.throws(() => sp.abrirPortal());
        for (const modo of ["assinatura", "apoio", "gratuito", "apoio&produto=outro"]) {
          if (modo !== "gratuito" && modalidades.includes(modo))
            assert.equal(sp.abrirPortal(modo), destino);
          else assert.throws(() => sp.abrirPortal(modo));
        }
        assert.throws(() => sp.franquia());
        assert.equal(sp.planos, undefined);
      }
    }
    const cruzado = Object.values(retornos).find(r => r !== retorno);
    for (const troca of [
      { retorno: cruzado, marca: cruzado + "marca.svg" }, { portal: "https://outro.example" },
      { modalidades: [] }, { modalidades: ["apoio", "apoio"] }, { franquia: "false" },
      { maxAge: 60 }, { max_age: 60 },
    ]) {
      const entrada = { ...dados, modalidades: ["assinatura"], ...troca };
      assert.throws(() => cadastro(entrada));
      assert.throws(() => iniciar(entrada, null));
      assert.throws(() => identidade.iniciar(entrada, null));
    }
    const sp = iniciar({ ...dados, modalidades: ["gratuito", "apoio"] }, { setItem() {} });
    const url = new URL(await sp.entrar());
    assert.equal(url.origin + url.pathname, base + "/authorize");
    assert.deepEqual([...url.searchParams.keys()].sort(), [
      "client_id", "code_challenge", "code_challenge_method", "nonce",
      "redirect_uri", "response_type", "scope", "state",
    ]);
    assert.equal(url.searchParams.get("client_id"), produto);
    assert.equal(url.searchParams.get("redirect_uri"), retorno);
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("scope"), "openid direitos");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  }
  assert.equal(rede.mock.callCount(), 0);
});

test("hooks recusam versão divergente e substituição pelo pacote de integração", () => {
  for (const fn of ["prepare", "assemble", "verify", "published"])
    assert.throws(() => hooks[fn]({ payload: { version: "outra" } }), assert.AssertionError);
  const asset = pkg.agentsGovernance.release.assets[0];
  const source = asset.source;
  try {
    asset.source = "dist/guinalzid.mjs";
    assert.throws(() => hooks.assemble({ payload: { version: pkg.version } }), assert.AssertionError);
  } finally {
    asset.source = source;
  }
});
