/* https://github.com/GuinalzID/ServiceProvider · FT-002 · RCF.md · SPDX-License-Identifier: MPL-2.0 */
import { capacidades, perfilOperacional, semPrazoLocal } from "./cadastro.mjs";
import { base64url, createLocalJWKSet, jwtVerify } from "jose";
const segredo = () =>
  base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
export function exigir(ok) {
  if (!ok) throw Error("Direito ou sessão não confirmado. Tente novamente.");
}
const id = /^[a-z][a-z0-9-]{0,63}$/;
const resumo = async (...dados) => base64url.encode(new Uint8Array(
  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(dados))),
));
const operacaoValida = (v) => typeof v === "string" && v.length > 0 && v.length <= 256;
const semConfirmacao = (token) =>
  !("guinalz_confirmacao" in token || "guinalz_confirmacao_ate" in token);

// Limita os bytes já descomprimidos, mesmo sem Content-Length.
async function lerJson(r, limite, sinal) {
  const leitor = r.body?.getReader();
  try {
    const tamanho = r.headers.get("content-length");
    exigir(leitor && r.status === 200 && !r.redirected &&
      r.headers.get("cache-control")?.split(",").some(d => d.trim().toLowerCase() === "no-store") &&
      /^application\/json(?:\s*;|$)/i.test(r.headers.get("content-type")) &&
      (tamanho === null || (/^\d+$/.test(tamanho) && Number(tamanho) <= limite)));
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let texto = "";
    for (;;) {
      sinal.throwIfAborted();
      const { done, value } = await leitor.read();
      sinal.throwIfAborted();
      if (done) return JSON.parse(texto + decoder.decode());
      limite -= value.byteLength;
      exigir(limite >= 0);
      texto += decoder.decode(value, { stream: true });
    }
  } catch (erro) {
    void leitor?.cancel().catch(() => {});
    throw erro;
  } finally {
    leitor?.releaseLock();
  }
}

/** Instanciar sob demanda, uma vez por produto e aba. Não recebe documentos locais. */
export function iniciarSessao(config, armazenamento, integrar) {
  semPrazoLocal(config);
  config = structuredClone(config);
  // O acesso ao getter pode falhar em janelas com armazenamento bloqueado.
  if (armazenamento === undefined) {
    try {
      armazenamento = globalThis.sessionStorage;
    } catch {
      armazenamento = null;
    }
  }
  const habilitada = config.indicacoes === true;
  const escopo = habilitada ? "openid direitos indicacoes" : "openid direitos";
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
  } = config;
  if (!integrar) exigir(ambiente === "producao" && !habilitarFranquia && !habilitada);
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
    controle = new AbortController();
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
  const complemento = integrar?.({
    habilitada, recursos, ambiente, chave, url, habilitarFranquia, atual,
  });
  function trocar() {
    limparObservacao();
    versao++;
    controle.abort();
    controle = new AbortController();
    sessaoId = token = perfil = undefined;
    complemento?.trocar({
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
        convite: complemento?.convite,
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
    const sinal = AbortSignal.any([controle.signal, AbortSignal.timeout(10000)]);
    const r = await fetch(emissor + "/token", {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: sinal,
      body: new URLSearchParams({
        code: q.get("code"),
        grant_type: "authorization_code",
        client_id: cliente,
        redirect_uri: retorno,
        code_verifier: t.verificador,
      }),
    });
    const dados = await lerJson(r, 65536, sinal);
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
    complemento?.restaurar(t.convite);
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
    complemento?.limparConvite();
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

  async function lerComSessao(caminho, sinal, headers) {
    const inicio = atual();
    exigir(inicio && ambiente === "producao");
    const sinais = [controle.signal, AbortSignal.timeout(15000)];
    if (sinal !== undefined) sinais.push(sinal);
    const signal = AbortSignal.any(sinais);
    signal.throwIfAborted();
    const destino = emissor + caminho;
    const resposta = await fetch(destino, {
      method: "GET",
      headers: { ...headers, Authorization: "Bearer " + token },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal,
    });
    if (signal.aborted || inicio !== atual() || resposta.redirected || resposta.url !== destino) {
      void resposta.body?.cancel().catch(() => {});
      signal.throwIfAborted();
      exigir(false);
    }
    return { resposta, signal };
  }

  async function requisitarDireitos(opcoes) {
    exigir(opcoes && typeof opcoes === "object" && !Array.isArray(opcoes) &&
      Reflect.ownKeys(opcoes).every(k => k === "requisicao" || k === "sinal" || k === "versao"));
    exigir(!("versao" in opcoes) || Object.hasOwn(opcoes, "versao"));
    const versaoApi = Object.hasOwn(opcoes, "versao") ? opcoes.versao : 1;
    exigir(versaoApi === 1 || versaoApi === 2);
    const { requisicao, sinal } = opcoes;
    exigir(typeof requisicao === "string" &&
      /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(requisicao));
    const caminho = (versaoApi === 2 ? "/v2/produtos/" : "/v1/produtos/") + produto + "/direitos";
    const { resposta, signal } = await lerComSessao(caminho, sinal, {
      Accept: "application/json",
      "X-Request-Id": requisicao,
      "X-Contexto": "aplicativo",
    });
    signal.throwIfAborted();
    exigir(atual());
    return resposta;
  }

  return Object.freeze({
    ...(complemento ? complemento.api : { requisitarDireitos }),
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
    entrar,
    concluir,
    solicitarConfirmacao,
    confirmarAcao,
    concluirConfirmacao,
    sair,
    perfil: atual,
    async consultarPerfil({ sinal } = {}) {
      const inicio = atual();
      if (!inicio || ambiente !== "producao") return null;
      try {
        const { resposta, signal } = await lerComSessao("/userinfo", sinal);
        const { sub, guinalz_perfil: p } = await lerJson(resposta, 144 * 1024, signal);
        if (signal.aborted || inicio !== atual() || sub !== inicio.sujeito || !p)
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
    observar(fn) {
      ouvintes.add(fn);
      fn(atual());
      return () => ouvintes.delete(fn);
    },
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
