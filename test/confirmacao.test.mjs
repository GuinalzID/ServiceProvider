/* GuinalzID/ServiceProvider · FT-016 · RCF.md · MPL-2.0 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { CompactSign, exportJWK, generateKeyPair, SignJWT } from "jose";
import { adotar, cadastro, iniciar, leitorConfiguracao } from "../dist/guinalzid.mjs";
import { publicacao } from "../assinar.mjs";

const emissor = "https://id.guinalz.com";
const scope = "openid direitos";
const agora = 1800000000;
const operacao = crypto.randomUUID();
const { publicKey, privateKey } = await generateKeyPair("RS256");
const kid = "ficticio";
const chaves = { keys: [{ ...await exportJWK(publicKey), kid }] };
const entrada = (produto) => {
  const retorno = produto === "livrame" ? "https://www.livra.me/" : "https://lucrodebordo.jcem.pro/";
  return {
    cliente: produto, produto, nome: produto, retorno, marca: retorno + "marca.png",
    ambiente: "producao", emissor, api: emissor, portal: emissor, idps: ["google"],
    recursos: {}, modalidades: ["assinatura"], chaves,
  };
};
const assinar = (typ, dados) => new SignJWT(dados)
  .setProtectedHeader({ typ, kid, alg: "RS256" }).setJti(crypto.randomUUID()).sign(privateKey);

// Nenhuma conexão externa. Só o transporte é simulado, inclusive após recriar o SP na aba.
function ambiente(t, produto = "livrame", capacidades = {}) {
  t.mock.timers.enable({ apis: ["Date"], now: agora * 1000 });
  const { publica } = cadastro({ ...entrada(produto), ...capacidades });
  let item, pedido, ajustes, trocas = 0;
  const aba = {
    getItem: () => item ?? null,
    setItem: (_, v) => { item = v; },
    removeItem: () => { item = undefined; },
  };
  const cliente = () => iniciar(publica, aba);
  const sp = cliente();
  t.mock.method(globalThis, "fetch", async (url, op) => {
    if (url === emissor + "/revoke") {
      assert.equal(op.body.get("client_id"), produto);
      assert.ok(op.body.get("token"));
      return new Response(null, { status: 204 });
    }
    trocas++;
    assert.equal(url, emissor + "/token");
    assert.equal(op.method, "POST");
    assert.equal(op.body.get("client_id"), produto);
    assert.equal(op.body.get("redirect_uri"), publica.retorno);
    assert.equal(op.body.get("code"), "codigo");
    assert.equal(createHash("sha256").update(op.body.get("code_verifier")).digest("base64url"),
      pedido.get("code_challenge"));
    const comum = { iss: emissor, sub: "titular", sid: "sessao", iat: agora, exp: agora + 300 };
    const modo = pedido.get("guinalz_confirmacao");
    const id = {
      ...comum, aud: produto, nonce: pedido.get("nonce"),
      ...(modo && { guinalz_confirmacao: modo, auth_time: modo === "nova" ? agora : agora - 420,
        guinalz_confirmacao_ate: agora + 80 }),
      ...ajustes.id,
    };
    const acesso = {
      ...comum, aud: emissor, client_id: produto, produto, ambiente: "producao",
      perfil: "aplicativo", scope, ...ajustes.acesso,
    };
    return Response.json({
      scope, token_type: "Bearer", id_token: await assinar("JWT", id),
      access_token: await assinar("at+jwt", acesso),
    }, { headers: { "Cache-Control": "no-store" } });
  });
  function retorno(url, modo, campos = {}) {
    const destino = new URL(url);
    pedido = destino.searchParams;
    ajustes = campos;
    assert.equal(destino.origin + destino.pathname, emissor + "/authorize");
    assert.equal(pedido.get("code_challenge_method"), "S256");
    assert.deepEqual(pedido.getAll("guinalz_confirmacao"), modo ? [modo] : []);
    assert.doesNotMatch(url + item, /max_age|maxAge|guinalz_confirmacao_ate/);
    assert.ok(!url.includes(operacao) && !item.includes(operacao));
    return publica.retorno + "?" + new URLSearchParams({
      code: "codigo", state: pedido.get("state"), iss: emissor,
    });
  }
  const login = async (id) => sp.concluir(retorno(await sp.entrar(), undefined, { id }));
  const solicitar = async (campos, nova = false) => retorno(
    await sp.solicitarConfirmacao(operacao, nova ? { nova } : undefined), nova ? "nova" : "1", campos,
  );
  return { sp, cliente, login, solicitar, retorno, trocas: () => trocas,
    alterar(fn) { const dados = JSON.parse(item); fn(dados); item = JSON.stringify(dados); } };
}

for (const produto of ["livrame", "lucrodebordo"]) {
  for (const franquia of [false, true]) {
    test(produto + " com sessão e franquia " + franquia, async (t) => {
      const { sp, login, trocas } = ambiente(t, produto, { franquia, modalidades: ["gratuito"] });
      await login();
      assert.throws(() => sp.abrirPortal());
      if (franquia) {
        const gravar = async (_, alterar) => alterar()[1];
        const rede = { origem: "https://rede.example" };
        const { texto } = await sp.franquia({ gravar, rede }).emitir();
        assert.equal(texto.split(" ").at(-2), entrada(produto).retorno);
      } else assert.throws(() => sp.franquia());
      assert.equal(trocas(), 1);
    });
  }
  test(produto + " aceita a validade da Conta e limita a prova pelos dois tokens", async (t) => {
    const { login, solicitar, cliente, trocas } = ambiente(t, produto);
    await login();
    for (const [campos, segundos] of [
      [{}, 80], [{ id: { exp: agora + 20 } }, 20], [{ acesso: { exp: agora + 45 } }, 45],
    ]) {
      const href = await solicitar(campos);
      const retorno = cliente();
      const prova = await retorno.concluirConfirmacao(href, operacao);
      assert.ok(Object.isFrozen(prova));
      assert.deepEqual(prova, {
        confirmada: true, operacao, autenticadoEm: (agora - 420) * 1000,
        validoAte: (agora + segundos) * 1000,
      });
      await assert.rejects(retorno.concluirConfirmacao(href, operacao));
    }
    assert.equal(trocas(), 4);
  });
}

test("o consumidor pode exigir maior frescor e pedir nova na mesma aba", async (t) => {
  const { sp, login, solicitar, retorno } = ambiente(t);
  await login();
  const prova = await sp.concluirConfirmacao(await solicitar(), operacao);
  assert.ok(Date.now() - prova.autenticadoEm >= 60000);
  let destino;
  globalThis.location = { assign(url) { destino = url; } };
  t.after(() => { delete globalThis.location; });
  await sp.confirmarAcao(operacao, { nova: true });
  const renovada = await sp.concluirConfirmacao(retorno(destino, "nova"), operacao);
  assert.equal(renovada.autenticadoEm, agora * 1000);
  await sp.confirmarAcao(operacao);
  retorno(destino, "1");
});

test("cadastro, inicialização e opções recusam prazos, mesmo vazios ou mistos", async (t) => {
  const { sp, login, trocas } = ambiente(t);
  const d = entrada("livrame");
  assert.doesNotMatch(JSON.stringify(cadastro(d)), /maxAge|max_age/);
  await login();
  for (const campo of ["maxAge", "max_age"]) {
    for (const valor of [undefined, null, 60]) {
      const opcoes = { [campo]: valor, nova: true };
      assert.throws(() => cadastro({ ...d, ...opcoes }), /maxAge/);
      assert.throws(() => iniciar({ ...d, ...opcoes }), /maxAge/);
      await assert.rejects(adotar({ ...d, ...opcoes }), /maxAge/);
      assert.throws(() => leitorConfiguracao(opcoes), /maxAge/);
      await assert.rejects(publicacao(d, opcoes), /maxAge/);
      await assert.rejects(sp.entrar(opcoes), /maxAge/);
      await assert.rejects(sp.solicitarConfirmacao(operacao, opcoes), /maxAge/);
      await assert.rejects(sp.confirmarAcao(operacao, opcoes), /maxAge/);
    }
  }
  for (const opcoes of [null, 10, [], { nova: 1 }, { nova: "true" }, { guinalz_confirmacao: "1" }])
    await assert.rejects(sp.solicitarConfirmacao(operacao, opcoes));
  await assert.rejects(sp.entrar({ nova: true }));
  await assert.rejects(sp.entrar({ guinalz_confirmacao: ["nova", "1"] }));
  assert.equal(trocas(), 1);
});

test("configuração assinada com prazo legado falha mesmo com revisão válida em cache", async () => {
  const { publicKey: raiz, privateKey: privada } = await generateKeyPair("ES256");
  const base = "https://config.example";
  const dados = { produto: "teste", cliente: "teste", ambiente: "teste" };
  let config, manifesto;
  const ler = leitorConfiguracao({ ...dados, base, raiz, minima: 1 },
    async (url) => Response.json(url.endsWith("manifesto.json") ? manifesto : config), () => 15);
  async function publicar(revisao, campos) {
    config = { dados: JSON.stringify({ ...dados, ...campos }) };
    const hash = createHash("sha256").update(config.dados).digest("base64url");
    const corpo = JSON.stringify({ ...dados, base, inicio: 10, fim: 20, revisao, hash });
    manifesto = { jws: await new CompactSign(new TextEncoder().encode(corpo))
      .setProtectedHeader({ alg: "ES256", typ: "guinalzid-config+jws" }).sign(privada) };
  }
  await publicar(1, {});
  assert.equal((await ler()).revisao, 1);
  await publicar(2, { max_age: 10 });
  await assert.rejects(ler(), /max_age/);
  await publicar(3, { maxAge: 15 });
  await assert.rejects(ler(), /maxAge/);
  await publicar(4, {});
  assert.equal((await ler()).revisao, 4);
});

test("login comum não admite marcadores de confirmação, mesmo isolados", async (t) => {
  const { sp, login, retorno, trocas } = ambiente(t);
  for (const id of [{ guinalz_confirmacao: "1" }, { guinalz_confirmacao_ate: agora + 50 },
    { guinalz_max_age: 20 }, { guinalz_confirmacao: null }])
    await assert.rejects(login(id));
  assert.ok((await login({ auth_time: agora })).sujeito);
  const url = retorno(await sp.entrar());
  await assert.rejects(sp.concluirConfirmacao(url, operacao));
  assert.equal(trocas(), 5);
});

test("recusa provas ausentes, antigas, contraditórias, trocadas ou com modo alterado", async (t) => {
  const { login, solicitar, cliente, trocas } = ambiente(t);
  await login();
  const casos = [
    [{ guinalz_confirmacao: undefined, guinalz_confirmacao_ate: undefined }],
    [{ guinalz_confirmacao: undefined }], [{ guinalz_confirmacao: 1 }],
    [{ guinalz_confirmacao: "nova" }], [{ guinalz_confirmacao: "1" }, {}, true],
    [{ auth_time: agora - 1 }, {}, true], [{ auth_time: undefined }],
    [{ auth_time: agora + 1 }], [{ auth_time: agora - 0.5 }], [{ auth_time: 0 }],
    [{ guinalz_confirmacao_ate: undefined }], [{ guinalz_confirmacao_ate: agora }],
    [{ guinalz_confirmacao_ate: agora - 421 }], [{ guinalz_confirmacao_ate: agora + 1.5 }],
    [{ guinalz_confirmacao_ate: String(agora + 50) }], [{ guinalz_max_age: 10 }],
    [{ max_age: 10 }], [{ nonce: "outro" }], [{ aud: "outro" }],
    [{ azp: "outro" }], [{ client_id: "outro" }],
    [{ sid: "outra" }, { sid: "outra" }], [{ sub: "outro" }, { sub: "outro" }],
    [{}, { sub: "outro" }], [{}, { client_id: "outro" }], [{}, { auth_time: agora }],
    [{}, { guinalz_confirmacao: "1" }], [{}, { guinalz_max_age: 10 }],
    [{ exp: agora }], [{}, { exp: agora }],
  ];
  for (const [id, acesso, nova] of casos) {
    const href = await solicitar({ id, acesso }, nova);
    const sp = cliente();
    await assert.rejects(sp.concluirConfirmacao(href, operacao), JSON.stringify([id, acesso, nova]));
    assert.equal(sp.perfil(), null);
  }
  assert.equal(trocas(), casos.length + 1);
});

test("recusa, saída, troca da operação e adulteração da aba impedem a troca do código", async (t) => {
  const { sp, login, solicitar, alterar, trocas } = ambiente(t);
  await assert.rejects(sp.solicitarConfirmacao(operacao));
  await login();
  const anterior = sp.perfil();
  const href = await solicitar();
  await assert.rejects(sp.concluirConfirmacao(href.replace("code=codigo", "error=access_denied"), operacao));
  assert.equal(sp.perfil(), anterior);
  await assert.rejects(sp.concluirConfirmacao(href, operacao));
  await assert.rejects(sp.concluirConfirmacao(await solicitar(), "outra"));
  await assert.rejects(sp.concluir(await solicitar()));
  for (const extra of ["&max_age=1", "&guinalz_confirmacao=nova", "&state=repetido"])
    await assert.rejects(sp.concluirConfirmacao(await solicitar() + extra, operacao));
  for (const mudar of [
    t => { t.confirmacao.modo = "1"; }, t => { t.confirmacao.inicio--; },
    t => { t.confirmacao.maxAge = 10; }, t => { t.fim = Date.now(); },
  ]) {
    const url = await solicitar({}, true);
    alterar(mudar);
    await assert.rejects(sp.concluirConfirmacao(url, operacao));
  }
  const pendente = await solicitar();
  await sp.sair({ revogar: true });
  assert.equal(globalThis.fetch.mock.calls.at(-1).arguments[0], emissor + "/revoke");
  await assert.rejects(sp.concluirConfirmacao(pendente, operacao));
  assert.equal(trocas(), 1);
});
