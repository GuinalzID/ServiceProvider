/* GuinalzID/ServiceProvider · RCF.md · FT-002 · MPL-2.0 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { iniciar } from "../dist/guinalzid.mjs";
const cfg = JSON.parse(readFileSync("config/exemplo.json"));
const { publicKey } = await crypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    hash: "SHA-256",
    publicExponent: new Uint8Array([1, 0, 1]),
    modulusLength: 2048,
  },
  false,
  ["verify", "sign"],
);
cfg.chaves = { keys: [await crypto.subtle.exportKey("jwk", publicKey)] };
test("perfis, retorno e isolamento do portal", () => {
  assert.throws(() => iniciar({ ...cfg, api: cfg.portal }, {}));
  assert.throws(() =>
    iniciar({ ...cfg, retorno: "http://teste.example/" }, {}),
  );
  assert.throws(() => iniciar({ ...cfg, modalidades: ["gratuito"] }, {}).abrirPortal("apoio"));
  assert.equal(
    iniciar(cfg, {}).abrirPortal(),
    "https://portal.example/portal/?produto=demo&modo=assinatura",
  );
});
test("transação de uso único, state inválido e recusa de armazenamento", async () => {
  const tab = new Map(),
    s = {
      getItem: (k) => tab.get(k),
      setItem: (k, v) => tab.set(k, v),
      removeItem: (k) => tab.delete(k),
    };
  const c = iniciar(cfg, s),
    u = new URL(await c.entrar());
  assert.equal(u.searchParams.get("code_challenge").length, 43);
  assert.equal(u.searchParams.has("code_verifier"), false);
  await assert.rejects(
    c.concluir(cfg.retorno + "?iss=" + cfg.emissor + "&state=x&code=1"),
  );
  assert.equal(tab.size, 0);
  assert.equal(c.perfil(), null);
  await assert.rejects(
    iniciar(cfg, {
      setItem() {
        throw Error("negado");
      },
    }).entrar(),
  );
  await assert.rejects(c.executar("abrir", () => assert.fail()));
});

import { cadastro } from "../dist/guinalzid.mjs";
test("um cadastro para três produtos sem segredos no navegador", async () => {
  const entrada = {
    ...cfg,
    segredo: "privado",
    chaves: { keys: [{ ...cfg.chaves.keys[0], kid: "k1" }] },
  };
  for (const produto of ["livrame", "lucrodebordo", "demo"]) {
    const d = {
      ...entrada,
      produto,
      franquia: produto === "livrame",
      dias: produto === "lucrodebordo" ? 30 : 0,
      modalidades: ["gratuito", "assinatura"],
    };
    const { publica, conta, preflight } = cadastro(d);
    assert.equal(JSON.stringify(publica).includes("privado"), false);
    assert.deepEqual(preflight[produto], ["https://produto.example"]);
    assert.equal(conta.terceiro.dias, d.dias);
    const sp = iniciar(publica, null);
    assert.throws(() => sp.abrirPortal("apoio"));
    assert.throws(() => sp.escopoLocal());
    assert.equal(await sp.sairDoSSO(), cfg.emissor + "/logout");
    assert.equal(sp.perfil(), null);
  }
  for (const delta of [
    { dias: 31 },
    { modalidades: ["gratuito", "gratuito"] },
    { franquia: "true" },
    { marca: "https://outro.example/img" },
    { chaves: { keys: [{ ...entrada.chaves.keys[0], d: "x" }] } },
  ])
    assert.throws(() => cadastro({ ...entrada, ...delta }));
});

test("mesmas capacidades para ambos os prestadores e um terceiro em teste", () => {
  const chaves = { keys: [{ ...cfg.chaves.keys[0], kid: "k1" }] };
  for (const produto of ["livrame", "lucrodebordo", "demo"]) {
    for (const franquia of [false, true]) {
      for (const modalidades of [["gratuito"], ["apoio"], ["assinatura"], ["apoio", "assinatura"]]) {
        const { publica, conta } = cadastro({ ...cfg, chaves, produto, franquia, modalidades });
        assert.equal(publica.franquia, franquia);
        assert.deepEqual(publica.modalidades, modalidades);
        assert.ok(!("franquia" in conta[cfg.cliente] || "modalidades" in conta[cfg.cliente]));
        const sp = iniciar(publica, null);
        publica.modalidades.reverse();
        publica.modalidades.push("apoio", "assinatura");
        for (const modo of ["assinatura", "apoio"]) {
          if (modalidades.includes(modo))
            assert.equal(sp.abrirPortal(modo), cfg.portal + "/portal/?produto=" + produto + "&modo=" + modo);
          else assert.throws(() => sp.abrirPortal(modo));
        }
        assert.throws(() => sp.abrirPortal("gratuito"));
        assert.throws(() => sp.abrirPortal("apoio&produto=outro"));
        assert.throws(() => sp.franquia());
      }
    }
  }
});

import { publicacao } from "../assinar.mjs";
import { leitorConfiguracao } from "../dist/guinalzid.mjs";
test("publicação estática, carga única, rotação, rollback e interrupção parcial", async () => {
  const { privateKey, publicKey } = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign", "verify"],
  );
  const base = "https://config.example";
  const preparar = (revisao, kid) =>
    publicacao(
      { ...cfg, chaves: { keys: [{ ...cfg.chaves.keys[0], kid }] } },
      { base, revisao, inicio: 10, fim: 20, privada: privateKey },
    );
  const um = await preparar(1, "a"),
    dois = await preparar(2, "b");
  const dados = new Map(um);
  let agora = 12,
    leituras = 0;
  const ler = leitorConfiguracao(
    {
      base,
      produto: cfg.produto,
      cliente: cfg.cliente,
      raiz: publicKey,
      minima: 1,
    },
    async (url, op) => {
      leituras++;
      assert.equal(op.credentials, "omit");
      assert.equal(op.redirect, "error");
      return Response.json(JSON.parse(dados.get(url.slice(base.length + 1))));
    },
    () => agora,
  );
  const [a, b] = await Promise.all([ler(), ler()]);
  assert.equal(leituras, 2);
  assert.equal(a.config.chaves.keys[0].kid, "a");
  a.config.produto = "outro";
  assert.equal(b.config.produto, cfg.produto);
  dados.set(...dois[1]);
  assert.equal((await ler()).contingencia, true);
  dados.set(dois[0][0], um[0][1]);
  assert.equal((await ler()).revisao, 1);
  dados.set(...dois[0]);
  assert.equal((await ler()).config.chaves.keys[0].kid, "b");
  dados.set(...um[1]);
  assert.equal((await ler()).revisao, 2);
  agora = 20;
  await assert.rejects(ler());
});

import { avisoEssencial } from "../dist/guinalzid.mjs";
test("aviso livre com recusa, revisão, retirada e indisponibilidade de armazenamento", () => {
  const m = new Map();
  const parametros = {
    produto: "lucrodebordo",
    revisao: 2,
    alterar() {},
    armazenamento: {
      getItem: (k) => m.get(k),
      setItem: (k, v) => m.set(k, v),
      removeItem: (k) => m.delete(k),
    },
  };
  const aviso = avisoEssencial(parametros);
  assert.equal(aviso.conferir().aceito, false);
  assert.equal(aviso.aceitar().aceito, true);
  const novo = avisoEssencial({ ...parametros, revisao: 3 });
  assert.equal(novo.conferir().aceito, false);
  assert.equal(aviso.retirar().aceito, false);
  assert.equal(m.size, 0);
  const local = avisoEssencial({ ...parametros, armazenamento: null });
  assert.deepEqual(local.aceitar(), { aceito: true, transitorio: true });
  local.encerrar();
  assert.throws(() => local.aceitar());
  aviso.encerrar();
  novo.encerrar();
});
