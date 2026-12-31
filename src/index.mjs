/* https://github.com/GuinalzID/ServiceProvider · FT-002 · RCF.md · SPDX-License-Identifier: MPL-2.0 */
import { acesso } from "./franquia.ts";
import { transacao } from "./local.mjs";
import { capacidades, perfilOperacional, semPrazoLocal } from "./cadastro.mjs";
export { cadastro } from "./cadastro.mjs";
import { criarCliente, permite } from "@jcempro/assinaturas";
import { lerCorpo } from "@jcempro/assinaturas/validacao";
import { base64url, createLocalJWKSet, jwtVerify } from "jose";
const segredo = () =>
  base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
function exigir(ok) {
  if (!ok) throw Error("Direito ou sessão não confirmado. Tente novamente.");
}
const id = /^[a-z][a-z0-9-]{0,63}$/;
const resumo = async (...dados) => base64url.encode(new Uint8Array(
  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(dados))),
));
const operacaoValida = (v) => typeof v === "string" && v.length > 0 && v.length <= 256;
const semConfirmacao = (token) =>
  !("guinalz_confirmacao" in token || "guinalz_confirmacao_ate" in token);

/** Instanciar sob demanda, uma vez por produto e aba. Não recebe documentos locais. */
export function iniciar(config, armazenamento) {
  semPrazoLocal(config);
  // O acesso ao getter pode falhar em janelas com armazenamento bloqueado.
  if (armazenamento === undefined) {
    try {
      armazenamento = globalThis.sessionStorage;
    } catch {
      armazenamento = null;
    }
  }
  // O código é público e opaco. Só atravessa o login na transação temporária da aba.
  const habilitada = config.indicacoes === true;
  const escopo = habilitada ? "openid direitos indicacoes" : "openid direitos";
  const formatoConvite =
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
  let convite,
    restauro,
    participante = false,
    sequencia = 0;
  if (habilitada && globalThis.location?.hash.startsWith("#i=")) {
    const codigo = location.hash.slice(3);
    if (formatoConvite.test(codigo)) {
      convite = codigo;
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    }
  }
  function acompanhar(r, ordem) {
    if (ordem === sequencia && r.tipo === "sucesso") {
      participante = r.dados.estado === "aceita" && r.dados.ativa !== false;
      if (!["ausente", "renovar"].includes(r.dados.estado)) convite = undefined;
    }
    return r;
  }
  function verificarIndicacao() {
    exigir(habilitada && atual());
  }
  async function consultarIndicacoes() {
    verificarIndicacao();
    const ordem = ++sequencia;
    return acompanhar(await sdk.consultarIndicacoes(), ordem);
  }
  function notificarPrimeiroUso() {
    if (!habilitada || !atual()) return;
    if (participante) sdk.notificarPrimeiroUso();
    else if (restauro) {
      const cliente = sdk;
      void restauro.then(() => {
        if (cliente === sdk && atual() && participante)
          cliente.notificarPrimeiroUso();
      });
    }
  }
  const { modalidades, franquia: habilitarFranquia } = capacidades(config);
  const {
    cliente,
    produto,
    emissor,
    api,
    portal,
    retorno,
    recursos,
    ambiente,
    chaves,
  } = structuredClone(config);
  const url = new URL(retorno);
  exigir(
    (ambiente === "teste" || perfilOperacional(config)) &&
      [cliente, produto].every((x) => typeof x === "string" && id.test(x)) &&
      url.href === retorno &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password,
  );
  const origens = [emissor, api, portal, url.origin];
  exigir(
    new Set(origens).size === (ambiente === "producao" ? 2 : 4) &&
      origens.every((u) => new URL(u).origin === u && u.startsWith("https://")),
  );
  exigir(!globalThis.location || location.origin === url.origin);
  exigir(
    recursos &&
      typeof recursos === "object" &&
      !Array.isArray(recursos) &&
      Object.entries(recursos).every(
        ([a, r]) => id.test(a) && typeof r === "string" && id.test(r),
      ),
  );
  exigir(
    chaves.keys.length &&
      chaves.keys.every((k) => k.kty === "RSA" && !k.d && !k.p && !k.q),
  );
  const resolver = createLocalJWKSet(chaves),
    chave = JSON.stringify([emissor, cliente, produto, ambiente, retorno]);
  let sessaoId;
  let versao = 0,
    token,
    perfil,
    controle = new AbortController(),
    sdk;
  const ouvintes = new Set();
  let timer, canal;
  // Entre abas só circula o aviso de invalidação da mesma sessão, sem sujeito ou credenciais.
  function limparObservacao() {
    clearTimeout(timer);
    canal?.close();
    canal = undefined;
  }
  function atual() {
    return perfil && perfil.fim > Date.now() ? perfil : null;
  }
  function avisar() {
    for (const fn of ouvintes)
      try {
        fn(atual());
      } catch {
        /* Erro da UI não impede invalidação. */
      }
  }
  function trocar() {
    limparObservacao();
    versao++;
    sequencia++;
    participante = false;
    restauro = undefined;
    controle.abort();
    sdk?.encerrar();
    controle = new AbortController();
    sessaoId = token = perfil = undefined;
    sdk = criarCliente({
      baseUrl: api,
      produto,
      obterToken: async () => (atual() ? token : null),
    });
    avisar();
  }
  trocar();
  async function preparar(confirmacao) {
    if (!confirmacao) trocar();
    const v = versao,
      state = segredo(),
      nonce = confirmacao?.nonce ?? segredo(),
      verificador = segredo();
    const challenge = base64url.encode(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(verificador),
        ),
      ),
    );
    exigir(v === versao);
    exigir(armazenamento);
    armazenamento.setItem(
      chave,
      JSON.stringify({
        state,
        nonce,
        verificador,
        convite,
        confirmacao,
        fim: Date.now() + 300000,
      }),
    );
    const q = new URLSearchParams({
      response_type: "code",
      scope: escopo,
      client_id: cliente,
      redirect_uri: retorno,
      code_challenge_method: "S256",
      code_challenge: challenge,
      state,
      nonce,
    });
    if (confirmacao) q.set("guinalz_confirmacao", confirmacao.modo);
    return emissor + "/authorize?" + q;
  }
  async function entrar(opcoes = {}) {
    semPrazoLocal(opcoes);
    exigir(!("guinalz_confirmacao" in opcoes || "nova" in opcoes));
    return preparar();
  }
  async function solicitarConfirmacao(operacao, opcoes = {}) {
    const p = atual(), v = versao;
    exigir(ambiente === "producao" && p && sessaoId && operacaoValida(operacao));
    exigir(opcoes && typeof opcoes === "object" && !Array.isArray(opcoes));
    semPrazoLocal(opcoes);
    exigir(Reflect.ownKeys(opcoes).every((k) => k === "nova"));
    const { nova = false } = opcoes;
    exigir(typeof nova === "boolean");
    const modo = nova ? "nova" : "1";
    const inicio = Math.floor(Date.now() / 1000);
    const sal = segredo();
    const par = await resumo(sal, p.sujeito, sessaoId);
    const nonce = await resumo(sal, cliente, par, operacao, modo, inicio);
    exigir(v === versao && p === atual());
    return preparar({ nonce, modo, inicio, sal, par });
  }
  async function confirmarAcao(operacao, opcoes) {
    const destino = await solicitarConfirmacao(operacao, opcoes);
    globalThis.location.assign(destino);
  }
  /** Consome a transação da aba antes da troca e nunca repete uma troca falha. */
  async function consumir(href, operacao) {
    const u = new URL(href),
      q = u.searchParams;
    exigir(
      !u.hash &&
        !u.username &&
        !u.password &&
        u.origin + u.pathname === retorno,
    );
    if (globalThis.location?.href === href)
      history.replaceState(null, "", retorno);
    exigir(armazenamento);
    const t = JSON.parse(armazenamento.getItem(chave));
    armazenamento.removeItem(chave);
    exigir(
      t &&
        Number.isSafeInteger(t.fim) && t.fim > Date.now() &&
        q.size === 3 && [t.state,t.nonce,t.verificador].every((x) =>
          typeof x === "string" && /^[A-Za-z0-9_-]{43}$/.test(x)) &&
        ["iss", "state", "code"].every((k) => q.getAll(k).length === 1) &&
        !q.has("error") &&
        q.get("iss") === emissor &&
        q.get("state") === t.state &&
        q.get("code"),
    );
    const versaoInicial = versao;
    const confirmacao = t.confirmacao;
    exigir(Boolean(confirmacao) === (operacao !== undefined));
    if (confirmacao) {
      const { sal, par, modo, inicio } = confirmacao;
      semPrazoLocal(confirmacao);
      exigir(operacaoValida(operacao) && (modo === "1" || modo === "nova") &&
        Number.isSafeInteger(inicio) && inicio > 0 &&
        await resumo(sal, cliente, par, operacao, modo, inicio) === t.nonce);
    }
    exigir(versaoInicial === versao);
    trocar();
    const v = versao;
    const r = await fetch(emissor + "/token", {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.any([controle.signal, AbortSignal.timeout(10000)]),
      body: new URLSearchParams({
        code: q.get("code"),
        grant_type: "authorization_code",
        client_id: cliente,
        redirect_uri: retorno,
        code_verifier: t.verificador,
      }),
    });
    exigir(r.ok && r.headers.get("cache-control")?.includes("no-store"));
    const dados = await lerCorpo(r, 65536);
    exigir(dados.token_type === "Bearer" && dados.scope === escopo);
    const verificar = (jwt, typ, audience) =>
      jwtVerify(jwt, resolver, {
        typ,
        issuer: emissor,
        audience,
        algorithms: ["RS256"],
        maxTokenAge: 300,
        requiredClaims: ["iat", "exp", "sid", "sub", "jti"],
      });
    const [{ payload: b }, { payload: a }] = await Promise.all([
      verificar(dados.id_token, "JWT", cliente),
      verificar(dados.access_token, "at+jwt", api),
    ]);
    exigir(
      b.nonce === t.nonce &&
        b.aud === cliente &&
        (b.azp === undefined || b.azp === cliente) &&
        (b.client_id === undefined || b.client_id === cliente) &&
        a.aud === api &&
        a.client_id === cliente &&
        a.produto === produto &&
        a.ambiente === ambiente &&
        a.perfil === "aplicativo" &&
        a.scope === escopo &&
        semConfirmacao(a) &&
        [a, b].every(
          (x) =>
            !("guinalz_max_age" in x || "max_age" in x || "maxAge" in x) &&
            Number.isSafeInteger(x.iat) &&
            Number.isSafeInteger(x.exp) &&
            x.exp > x.iat &&
            x.exp - x.iat <= 300,
        ) &&
        typeof a.sub === "string" && a.sub &&
        a.sub === b.sub &&
        typeof a.sid === "string" && a.sid &&
        a.sid === b.sid &&
        v === versao,
    );
    let prova;
    if (confirmacao) {
      const { auth_time: autenticacao, guinalz_confirmacao_ate: ate } = b;
      exigir(b.guinalz_confirmacao === confirmacao.modo &&
        Number.isSafeInteger(autenticacao) && autenticacao > 0 &&
        autenticacao <= b.iat && autenticacao <= a.iat &&
        (a.auth_time === undefined || a.auth_time === autenticacao) &&
        (confirmacao.modo !== "nova" || autenticacao >= confirmacao.inicio) &&
        Number.isSafeInteger(ate) && Number.isSafeInteger(ate * 1000) &&
        ate > autenticacao &&
        await resumo(confirmacao.sal, b.sub, b.sid) === confirmacao.par &&
        v === versao);
      const validoAte = Math.min(b.exp, a.exp, ate) * 1000;
      exigir(validoAte > Date.now());
      prova = Object.freeze({
        confirmada: true,
        operacao,
        autenticadoEm: autenticacao * 1000,
        validoAte,
      });
    } else exigir(semConfirmacao(b));
    sessaoId = b.sid;
    if (
      habilitada &&
      typeof t.convite === "string" &&
      formatoConvite.test(t.convite)
    )
      convite = t.convite;
    token = dados.access_token;
    perfil = Object.freeze({
      sujeito: b.sub,
      fim: Math.min(a.exp, b.exp) * 1000,
    });
    const restante = perfil.fim - Date.now();
    if (restante <= 0) {
      trocar();
      exigir(false);
    }
    timer = setTimeout(trocar, restante);
    timer.unref?.();
    if (typeof BroadcastChannel === "function") {
      try {
        const nome = base64url.encode(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(chave + a.sid),
            ),
          ),
        );
        if (v === versao) {
          canal = new BroadcastChannel("guinalzid:" + nome);
          canal.unref?.();
          canal.onmessage = ({ data }) => {
            if (data === "revogar" && v === versao) trocar();
          };
        }
      } catch {
        /* Sem canal, cada leitura ainda exige validação remota. */
      }
    }
    exigir(v === versao && atual());
    if (habilitada) restauro = consultarIndicacoes().catch(() => {});
    avisar();
    exigir(v === versao && atual() && (!prova || prova.validoAte > Date.now()));
    return prova ?? atual();
  }
  const concluir = (href) => consumir(href);
  async function concluirConfirmacao(href, operacao) {
    exigir(typeof operacao === "string" && operacao.length > 0);
    return consumir(href, operacao);
  }
  async function sair({ revogar = false } = {}) {
    convite = undefined;
    const anterior = token;
    if (revogar && anterior) {
      try {
        canal?.postMessage("revogar");
      } catch {
        /* Saída local tem precedência. */
      }
    }
    trocar();
    try {
      armazenamento.removeItem(chave);
    } catch {
      /* Sem persistência, a sessão local já foi descartada. */
    }
    if (revogar && anterior) {
      const r = await fetch(emissor + "/revoke", {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000),
        body: new URLSearchParams({ token: anterior, client_id: cliente }),
      });
      exigir(r.ok);
    }
  }
  /** Cada operação pede nova decisão. A expiração em voo só repete a leitura. */
  async function executar(acao, calculo, { sinal } = {}) {
    exigir(atual() && Object.hasOwn(recursos, acao));
    const v = versao,
      ativo = () => exigir(v === versao && atual() && !sinal?.aborted);
    async function conferir() {
      const r = await sdk.consultarDireitos({ sinal });
      ativo();
      exigir(
        r.tipo === "sucesso" && permite(r.dados, recursos[acao], Date.now()),
      );
      return Date.parse(r.dados.validoAte);
    }
    const fim = await conferir();
    ativo();
    const valor = await calculo();
    ativo();
    if (Date.now() >= fim) exigir((await conferir()) > Date.now());
    ativo();
    notificarPrimeiroUso();
    return valor;
  }
  let ultimo, identidade;
  // Referência estável só durante a sessão atual, inclusive se o mesmo titular voltar.
  function identidadeAtual() {
    const p = atual();
    if (p !== ultimo) {
      ultimo = p;
      identidade = p ? { uid: p.sujeito, offline: false } : null;
    }
    return identidade;
  }
  return Object.freeze({
    sairDoSSO: async () => {
      await sair();
      return emissor + "/logout";
    },
    async apagarDadosLocais(remover) {
      const p = atual();
      exigir(p && typeof remover === "function");
      const escopo = JSON.stringify([chave, p.sujeito]);
      await sair();
      await remover(escopo);
    },
    escopoLocal() {
      const p = atual();
      exigir(p);
      return JSON.stringify([chave, p.sujeito]);
    },
    franquia({ rede, gravar = transacao(chave) } = {}) {
      exigir(habilitarFranquia && atual());
      return acesso(identidadeAtual, gravar, rede, url.origin + "/");
    },
    entrar,
    concluir,
    solicitarConfirmacao,
    confirmarAcao,
    concluirConfirmacao,
    sair,
    perfil: atual,
    async consultarPerfil() {
      const inicio = atual(),
        v = versao;
      if (!inicio || ambiente !== "producao") return null;
      try {
        const r = await fetch(emissor + "/userinfo", {
          headers: { Authorization: "Bearer " + token },
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.any([
            controle.signal,
            AbortSignal.timeout(15000),
          ]),
        });
        if (
          !r.ok ||
          !/^application\/json(?:;|$)/i.test(r.headers.get("content-type"))
        )
          return null;
        const { sub, guinalz_perfil: p } = await r.json();
        if (v !== versao || inicio !== atual() || sub !== inicio.sujeito || !p)
          return null;
        const origens = {};
        for (const [campo, max] of [
          ["nome", 100],
          ["bio", 500],
          ["foto", 131100],
        ]) {
          if (typeof p[campo] !== "string" || Array.from(p[campo]).length > max)
            return null;
          if (p[campo]) {
            const origem = p.origens?.[campo];
            if (!["google", "microsoft", "yahoo", "facebook", "github", "gravatar"].includes(origem))
              return null;
            origens[campo] = origem;
          }
        }
        if (
          p.foto &&
          !/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(
            p.foto,
          )
        )
          return null;
        return Object.freeze({
          nome: p.nome,
          bio: p.bio,
          foto: p.foto,
          origens: Object.freeze(origens),
        });
      } catch {
        return null;
      }
    },
    executar,
    observar(fn) {
      ouvintes.add(fn);
      fn(atual());
      return () => ouvintes.delete(fn);
    },
    temConvite: () => !!convite,
    recusarConvite() {
      convite = undefined;
    },
    consultarIndicacoes,
    async criarConvite(o) {
      verificarIndicacao();
      const r = await sdk.criarConvite(o);
      if (r.tipo === "sucesso")
        exigir(r.dados.url === url.origin + "/#i=" + r.dados.codigo);
      return r;
    },
    async aceitarIndicacao({ politica, consentimento }, o) {
      verificarIndicacao();
      exigir(consentimento === true && convite);
      const ordem = ++sequencia;
      return acompanhar(
        await sdk.aceitarIndicacao(
          { politica, consentimento, codigo: convite },
          o,
        ),
        ordem,
      );
    },
    async retirarIndicacao(o) {
      verificarIndicacao();
      participante = false;
      restauro = undefined;
      const ordem = ++sequencia;
      return acompanhar(await sdk.retirarIndicacao(o), ordem);
    },
    notificarPrimeiroUso,
    declararPrimeiroUso(o) {
      verificarIndicacao();
      return sdk.declararPrimeiroUso(o);
    },
    ...(ambiente === "teste" ? { planos: (o) => sdk.listarPlanos(o) } : {}),
    direitos: (o) => sdk.consultarDireitos(o),
    abrirPortal(modo = "assinatura") {
      exigir(
        modalidades.includes(modo) && (modo === "assinatura" || modo === "apoio"),
      );
      if (ambiente === "producao")
        return portal + "/assinaturas?" + new URLSearchParams({ produto });
      return portal + "/portal/?" + new URLSearchParams({ produto, modo });
    },
  });
}

/** A mesma inicialização trata um retorno do emissor e uma abertura normal. */
export async function adotar(config, armazenamento) {
  const sp = iniciar(config, armazenamento);
  if (globalThis.location) {
    const url = new URL(location.href);
    if (
      url.origin + url.pathname === config.retorno &&
      (url.searchParams.has("code") || url.searchParams.has("error"))
    ) {
      await sp.concluir(url.href);
    }
  }
  return sp;
}

export { leitorConfiguracao } from "./publicacao.mjs";
export { avisoEssencial } from "./aviso.mjs";

import { montarIndicacoes } from "./painel.mjs";
export function homologarIndicacoes(produto, alvo) {
  return montarIndicacoes(produto, alvo, adotar);
}
