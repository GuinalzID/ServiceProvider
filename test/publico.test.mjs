// GuinalzID/ServiceProvider · MPL-2.0 · RCF.md · FT-002
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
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

test("identidade seleciona uma única versão de direitos e vincula o GET à sessão", async t => {
  compilar();
  const { iniciar } = await import("../dist/publico/guinalzid-identidade.mjs");
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const base = "https://id.guinalz.com";
  const escopo = "openid direitos";
  const requisicao = crypto.randomUUID();
  let token, resposta, pedido, durante;
  const rede = t.mock.method(globalThis, "fetch", async (url, op) => {
    if (url === base + "/token") return token;
    pedido = { url, op };
    durante?.();
    return resposta;
  });
  for (const [produto, retorno] of Object.entries({
    livrame: "https://www.livra.me/", lucrodebordo: "https://lucrodebordo.jcem.pro/",
  })) {
    let item;
    const sp = iniciar({
      ambiente: "producao", produto, cliente: produto, retorno, emissor: base, api: base,
      portal: base, recursos: {}, modalidades: ["assinatura"],
      chaves: { keys: [{ ...await exportJWK(publicKey), kid: "local" }] },
    }, {
      setItem(_, v) { item = v; }, getItem() { return item; }, removeItem() { item = null; },
    });
    const q = new URL(await sp.entrar()).searchParams;
    assert.equal(q.get("scope"), escopo);
    const assinar = (typ, claims) => new SignJWT({ iss: base, sid: "sessao", sub: "local", ...claims })
      .setProtectedHeader({ typ, kid: "local", alg: "RS256" }).setJti(crypto.randomUUID())
      .setIssuedAt().setExpirationTime("240s").sign(privateKey);
    const access = await assinar("at+jwt", {
      aud: base, client_id: produto, produto, perfil: "aplicativo", ambiente: "producao", scope: escopo,
    });
    token = Response.json({
      token_type: "Bearer", scope: escopo, access_token: access,
      id_token: await assinar("JWT", { aud: produto, nonce: q.get("nonce") }),
    }, { headers: { "Cache-Control": "no-store" } });
    await sp.concluir(retorno + "?" + new URLSearchParams({ iss: base, code: "opaco", state: q.get("state") }));
    const antes = rede.mock.callCount();
    for (const versao of [0, 3, -1, 1.5, null, false, true, undefined, "1", "2", "2?x", [2], {}])
      await assert.rejects(sp.requisitarDireitos({ requisicao, versao }));
    await assert.rejects(sp.requisitarDireitos(Object.assign(Object.create({ versao: 2 }), { requisicao })));
    for (const extra of [{ requisicao: "inválida" }, { produto: "outro" }, { url: base }, { method: "POST" },
      { headers: {} }, { contexto: "portal" }, { sinal: AbortSignal.abort() }])
      await assert.rejects(sp.requisitarDireitos({ requisicao, versao: 2, ...extra }));
    assert.equal(rede.mock.callCount(), antes);
    for (const [opcoes, versao, status] of [[{}, 1, 200], [{ versao: 1 }, 1, 200],
      [{ versao: 2 }, 2, 200], [{ versao: 2 }, 2, 401], [{ versao: 2 }, 2, 503]]) {
      const url = base + "/v" + versao + "/produtos/" + produto + "/direitos";
      resposta = Response.json({ versao, produto, requisicao }, { status });
      Object.defineProperty(resposta, "url", { value: url });
      const contagem = rede.mock.callCount();
      const recebida = await sp.requisitarDireitos({ requisicao, ...opcoes });
      assert.equal(rede.mock.callCount(), contagem + 1);
      assert.equal(recebida, resposta);
      assert.equal(recebida.bodyUsed, false);
      assert.equal(pedido.url, url);
      const { signal, headers, ...op } = pedido.op;
      assert.equal(signal.aborted, false);
      assert.deepEqual(op, { method: "GET", credentials: "omit", cache: "no-store",
        redirect: "error", referrerPolicy: "no-referrer" });
      assert.deepEqual(Object.keys(headers).sort(), ["Accept", "Authorization", "X-Contexto", "X-Request-Id"]);
      assert.equal(headers["X-Contexto"], "aplicativo");
      assert.equal(headers["X-Request-Id"], requisicao);
      assert.equal(headers.Accept, "application/json");
      assert.ok(headers.Authorization === "Bearer " + access);
    }
    const opcoes = { requisicao, versao: 2 };
    const url = base + "/v2/produtos/" + produto + "/direitos";
    for (const destino of [url.replace("/v2/", "/v1/"), url + "?x", url.replace(produto, "outro")]) {
      resposta = Object.defineProperty(new Response(null), "url", { value: destino });
      await assert.rejects(sp.requisitarDireitos(opcoes));
    }
    resposta = Object.defineProperty(new Response(null), "url", { value: url });
    const externo = new AbortController();
    durante = () => externo.abort();
    await assert.rejects(sp.requisitarDireitos({ ...opcoes, sinal: externo.signal }));
    assert.equal(pedido.op.signal.aborted, true);
    durante = () => { void sp.sair(); };
    await assert.rejects(sp.requisitarDireitos(opcoes));
    assert.equal(pedido.op.signal.aborted, true);
    durante = undefined;
    const fim = rede.mock.callCount();
    await assert.rejects(sp.requisitarDireitos(opcoes));
    assert.equal(rede.mock.callCount(), fim);
  }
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
