/* GuinalzID/ServiceProvider · RCF.md · FT-002 · licença pendente */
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
  assert.throws(() =>
    iniciar({ ...cfg, produto: "livrame" }, {}).abrirPortal("apoio"),
  );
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
