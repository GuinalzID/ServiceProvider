// GuinalzID/ServiceProvider · FT-006
import { test } from "node:test";
import assert from "node:assert/strict";
import { cadastro, iniciar } from "../dist/guinalzid.mjs";
const base = "https://id.guinalz.com";
const { publicKey } = await crypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    hash: "SHA-256",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
  },
  false,
  ["verify", "sign"],
);
const key = {
  ...(await crypto.subtle.exportKey("jwk", publicKey)),
  kid: "local",
};
for (const [produto, retorno] of Object.entries({
  livrame: "https://www.livra.me/",
  lucrodebordo: "https://lucrodebordo.jcem.pro/",
}))
  test("portal exclusivo e origens exatas " + produto, async () => {
    const d = {
      cliente: produto,
      produto,
      nome: produto,
      retorno,
      marca: retorno + "marca.png",
      ambiente: "producao",
      emissor: base,
      api: base,
      portal: base,
      idps: ["google"],
      recursos: {},
      modalidades: ["assinatura"],
      chaves: { keys: [key] },
    };
    const { publica } = cadastro(d);
    const sp = iniciar(publica, new Map());
    assert.equal(sp.planos, undefined);
    assert.equal(sp.abrirPortal(), base + "/assinaturas?produto=" + produto);
    assert.throws(() => sp.abrirPortal("apoio"));
    const cruzado = produto === "livrame" ? "https://lucrodebordo.jcem.pro/" : "https://www.livra.me/";
    for (const modalidades of [["gratuito"], ["apoio"], ["assinatura"], ["assinatura", "apoio"]]) {
      const { publica } = cadastro({ ...d, franquia: true, modalidades });
      const cliente = iniciar(publica, null);
      for (const modo of ["assinatura", "apoio"]) {
        if (modalidades.includes(modo))
          assert.equal(cliente.abrirPortal(modo), base + "/assinaturas?produto=" + produto);
        else assert.throws(() => cliente.abrirPortal(modo));
      }
      const misto = { ...d, modalidades, retorno: cruzado, marca: cruzado + "marca.png" };
      assert.throws(() => cadastro(misto));
      assert.throws(() => iniciar(misto, null));
    }
    for (const invalida of [
      { franquia: 1 },
      { franquia: null },
      { modalidades: undefined },
      { modalidades: [] },
      { modalidades: ["assinatura", "invalida"] },
      { modalidades: ["apoio", "apoio"] },
      { modalidades: "assinatura" },
      { modalidades: new Array(1) },
      { chaves: { keys: [key, key] } },
      { chaves: { keys: [{ ...key, dp: "privado" }] } },
      { cliente: "outro" },
      { retorno: retorno + "outra" },
      { api: "https://exemplo.org" },
      { indicacoes: true },
      { ambiente: "teste" },
      { portal: base + "/" },
    ]) {
      assert.throws(() => cadastro({ ...d, ...invalida }));
      assert.throws(() => iniciar({ ...publica, ...invalida }, new Map()));
    }
  });
