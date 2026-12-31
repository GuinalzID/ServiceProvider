/* https://github.com/GuinalzID/ServiceProvider · franquia Livra.me e aviso Lucro de Bordo · MPL-2.0 https://mozilla.org/MPL/2.0/ · RCF.md */

// src/franquia.ts
var porHora = 3;
var porDia = 7;
var bonusHoras = 240;
var hora = 36e5;
var dia = 24 * hora;
function saldo(c, t, habilitado = false) {
  const ultimos = c.usos.filter((u) => u > t - hora);
  const livre = habilitado && c.bonus > t;
  return {
    livre,
    ate: c.bonus,
    restam: Math.min(porHora - ultimos.length, porDia - c.usos.length),
    proximo: Math.max(
      ultimos.length >= porHora ? ultimos[0] + hora : 0,
      c.usos.length >= porDia ? c.usos[0] + dia : 0
    )
  };
}
function exigir(condicao, mensagem) {
  if (!condicao) throw Error(mensagem);
}
function acesso(atual, gravar, rede, produto, relogio = Date.now, gratuito = true) {
  const divulgacao = (codigo) => "Divulga\xE7\xE3o incentivada \xB7 Conhe\xE7a " + produto + " " + codigo;
  function sessao() {
    const p = atual();
    exigir(p?.uid, "Entre na Conta para calcular.");
    return p;
  }
  function alterar(p, acao) {
    return gravar(p.uid, (anterior) => {
      exigir(sessao() === p, "Sess\xE3o alterada.");
      const t = relogio();
      exigir(Number.isSafeInteger(t) && t >= 0, "Confira o rel\xF3gio.");
      const c = anterior === void 0 ? { versao: 2, instante: t, usos: [], bonus: 0 } : anterior;
      exigir(
        c && c.versao === 2 && Number.isSafeInteger(c.instante) && t >= c.instante && Number.isSafeInteger(c.bonus) && c.bonus >= 0 && c.bonus <= c.instante + bonusHoras * hora && Array.isArray(c.usos) && c.usos.length <= porDia && c.usos.every(
          (u, j) => Number.isSafeInteger(u) && u >= 0 && u <= c.instante && (!j || u >= c.usos[j - 1])
        ),
        "Confira o rel\xF3gio e os dados da franquia."
      );
      c.instante = t;
      c.ids ??= c.usos.map((_, i) => "anterior-" + i);
      exigir(
        Array.isArray(c.ids) && c.ids.length === c.usos.length && c.ids.every((x) => typeof x === "string"),
        "Registro inv\xE1lido."
      );
      c.ids = c.ids.filter((_, i) => c.usos[i] > t - dia);
      c.usos = c.usos.filter((u) => u > t - dia);
      if (c.desafio && t - c.desafio.emissao >= hora / 2) delete c.desafio;
      return [c, acao(c, t)];
    });
  }
  const consultar = () => alterar(sessao(), (c, t) => saldo(c, t, !!rede));
  function permitir(c, t) {
    exigir(gratuito, "Franquia gratuita indispon\xEDvel.");
    const s = saldo(c, t, !!rede);
    exigir(
      s.livre || s.restam > 0,
      "Franquia esgotada. Aguarde a renova\xE7\xE3o gratuita."
    );
    return s;
  }
  async function calcular(executar, sinal, id3 = crypto.randomUUID()) {
    const p = sessao();
    exigir(gratuito, "Franquia gratuita indispon\xEDvel.");
    exigir(
      typeof id3 === "string" && id3.length > 0 && id3.length <= 128,
      "Resolu\xE7\xE3o inv\xE1lida."
    );
    await alterar(p, (c, t) => {
      if (!c.ids?.includes(id3)) permitir(c, t);
    });
    exigir(sessao() === p && !sinal.aborted, "Pedido cancelado.");
    const resultado = await executar();
    const situacao = await alterar(p, (c, t) => {
      exigir(!sinal.aborted, "Pedido cancelado.");
      if (resultado.estado === "unico" && !c.ids?.includes(id3) && !permitir(c, t).livre) {
        c.usos.push(t);
        c.ids.push(id3);
      }
      return saldo(c, t, !!rede);
    });
    exigir(sessao() === p && !sinal.aborted, "Pedido cancelado.");
    return { resultado, situacao };
  }
  async function emitir() {
    const p = sessao();
    exigir(gratuito && rede && !p.offline, "Rede social n\xE3o dispon\xEDvel.");
    const codigo = Array.from(
      crypto.getRandomValues(new Uint8Array(16)),
      (n) => n.toString(16).padStart(2, "0")
    ).join("");
    return alterar(p, (c, t) => {
      exigir(c.bonus <= t, "B\xF4nus em vigor.");
      c.desafio = { origem: rede.origem, codigo, emissao: t };
      return { codigo, texto: divulgacao(codigo) };
    });
  }
  async function comprovar(link) {
    const p = sessao();
    exigir(gratuito && rede && !p.offline, "Rede social n\xE3o dispon\xEDvel.");
    const url = new URL(link);
    exigir(
      url.protocol === "https:" && url.origin === rede.origem && !url.username && !url.password && !url.hash && !url.search && url.href === link,
      "Endere\xE7o n\xE3o autorizado."
    );
    const id3 = rede.identificar(url);
    const desafio = await alterar(p, (c) => c.desafio);
    exigir(
      id3 && desafio && desafio.origem === rede.origem && /^[0-9a-f]{32}$/.test(desafio.codigo),
      "C\xF3digo ausente ou vencido."
    );
    const post = await rede.consultar(id3);
    return alterar(p, (c, t) => {
      exigir(
        c.desafio?.codigo === desafio.codigo && c.bonus <= t && t >= desafio.emissao && t - desafio.emissao < hora / 2 && post.id === id3 && post.url === link && post.publico === true && Number.isSafeInteger(post.data) && post.data >= desafio.emissao && post.data <= t && post.original === true && post.divulgacao === true && post.consumoUnico === true && !!rede.autor && !!rede.midia && post.autor === rede.autor && post.midia === rede.midia && !c.objetos?.includes(link) && post.texto === divulgacao(desafio.codigo) && Array.isArray(post.links) && post.links.includes(produto) && post.texto.split(/\s+/).includes(desafio.codigo),
        "Publica\xE7\xE3o n\xE3o comprovada."
      );
      c.objetos ??= [];
      c.objetos.push(link);
      delete c.desafio;
      c.bonus = t + bonusHoras * hora;
      return saldo(c, t, !!rede);
    });
  }
  return { consultar, calcular, emitir, comprovar };
}

// src/local.mjs
function transacao(chave) {
  return (uid, alterar) => new Promise((resolve, reject) => {
    const abrir = indexedDB.open("guinalzid-franquia-v2", 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore("cotas");
    abrir.onerror = () => reject(abrir.error);
    abrir.onsuccess = () => {
      const db = abrir.result;
      try {
        const tx = db.transaction("cotas", "readwrite");
        const store = tx.objectStore("cotas");
        const ler = store.get([chave, uid]);
        let valor, falha;
        tx.onabort = () => reject(falha || tx.error || Error("Transa\xE7\xE3o interrompida."));
        tx.oncomplete = () => resolve(valor);
        ler.onsuccess = () => {
          try {
            const [novo, resultado] = alterar(ler.result);
            valor = resultado;
            store.put(novo, [chave, uid]);
          } catch (erro) {
            falha = erro;
            tx.abort();
          }
        };
      } catch (erro) {
        reject(erro);
      } finally {
        db.close();
      }
    };
  });
}

// src/cadastro.mjs
var id = /^[a-z][a-z0-9-]{0,63}$/;
function exigir2(ok, campo) {
  if (!ok) throw Error("Cadastro inv\xE1lido em " + campo);
}
function endereco(valor, campo, origem = false) {
  let u;
  try {
    u = new URL(valor);
  } catch {
    exigir2(false, campo);
  }
  exigir2(
    u.protocol === "https:" && !u.username && !u.password && !u.search && !u.hash && (origem ? u.origin : u.href) === valor,
    campo
  );
  return u.origin;
}
function perfilOperacional(d) {
  const base = "https://id.guinalz.com";
  return d.ambiente === "producao" && d.cliente === d.produto && (d.produto === "livrame" && d.retorno === "https://www.livra.me/" || d.produto === "lucrodebordo" && d.retorno === "https://lucrodebordo.jcem.pro/") && d.emissor === base && d.api === base && d.portal === base && !d.indicacoes && Array.isArray(d.chaves?.keys) && d.chaves.keys.length > 0 && d.chaves.keys.every(
    (k) => k?.kty === "RSA" && k.e === "AQAB" && typeof k.kid === "string" && /^[\w.-]{1,100}$/.test(k.kid) && typeof k.n === "string" && /^[\w-]{342,}$/.test(k.n) && (!k.alg || k.alg === "RS256") && (!k.use || k.use === "sig") && !["p", "q", "d", "dp", "dq", "qi", "oth"].some(
      (x) => Object.hasOwn(k, x)
    )
  ) && new Set(d.chaves.keys.map((k) => k.kid)).size === d.chaves.keys.length;
}
function capacidades({ franquia = false, modalidades }) {
  exigir2(typeof franquia === "boolean", "franquia");
  exigir2(Array.isArray(modalidades) && modalidades.length > 0, "modalidades");
  const lista = [...modalidades];
  exigir2(
    new Set(lista).size === lista.length && lista.every((m) => ["gratuito", "assinatura", "apoio"].includes(m)),
    "modalidades"
  );
  return { franquia, modalidades: lista };
}
function semPrazoLocal(d) {
  exigir2(!("maxAge" in d || "max_age" in d), "maxAge/max_age");
}
function cadastro(d) {
  semPrazoLocal(d);
  const {
    cliente,
    produto,
    nome,
    ambiente,
    emissor,
    api,
    portal,
    retorno,
    marca,
    idps,
    dias = 0,
    recursos,
    chaves
  } = d;
  for (const [k, v] of Object.entries({ produto, cliente }))
    exigir2(typeof v === "string" && id.test(v), k);
  exigir2(typeof nome === "string" && nome.trim() && nome.length <= 80, "nome");
  exigir2(ambiente === "teste" || perfilOperacional(d), "ambiente");
  exigir2(
    d.indicacoes === void 0 || typeof d.indicacoes === "boolean",
    "indicacoes"
  );
  const opcao = d.indicacoes ? { indicacoes: true } : {};
  const origem = endereco(retorno, "retorno");
  exigir2(endereco(marca, "marca") === origem, "marca");
  exigir2(
    (/* @__PURE__ */ new Set([
      origem,
      ...Object.entries({ emissor, api, portal }).map(
        ([k, v]) => endereco(v, k, true)
      )
    ])).size === (ambiente === "producao" ? 2 : 4),
    "origens"
  );
  exigir2(
    Array.isArray(idps) && idps.length && idps.every((v) => typeof v === "string" && id.test(v)) && new Set(idps).size === idps.length,
    "idps"
  );
  if (ambiente === "producao")
    exigir2(
      idps.every((id3) => ["google", "microsoft", "yahoo", "facebook", "github"].includes(id3)),
      "idps"
    );
  exigir2(Number.isInteger(dias) && dias >= 0 && dias <= 30, "dias");
  const declaradas = capacidades(d);
  exigir2(
    recursos && typeof recursos === "object" && !Array.isArray(recursos) && Object.entries(recursos).every(
      ([k, v]) => id.test(k) && typeof v === "string" && id.test(v)
    ),
    "recursos"
  );
  exigir2(Array.isArray(chaves?.keys) && chaves.keys.length, "chaves");
  const keys = chaves.keys.map((k) => {
    exigir2(
      k?.kty === "RSA" && typeof k.kid === "string" && /^[\w.-]{1,100}$/.test(k.kid) && typeof k.n === "string" && /^[\w-]{342,}$/.test(k.n) && k.e === "AQAB" && !["p", "q", "d", "dp", "dq", "qi", "oth"].some(
        (n) => Object.hasOwn(k, n)
      ) && (!k.alg || k.alg === "RS256") && (!k.use || k.use === "sig"),
      "chaves"
    );
    return { kty: "RSA", kid: k.kid, n: k.n, e: k.e, alg: "RS256", use: "sig" };
  });
  exigir2(new Set(keys.map((k) => k.kid)).size === keys.length, "kid");
  return {
    publica: {
      ...opcao,
      cliente,
      produto,
      ambiente,
      nome,
      marca,
      emissor,
      api,
      portal,
      retorno,
      recursos: { ...recursos },
      ...declaradas,
      chaves: { keys }
    },
    conta: {
      [cliente]: { ...opcao, nome, produto, retorno, idps: [...idps], dias }
    },
    preflight: { [produto]: [origem] }
  };
}

// src/index.mjs
import { criarCliente, permite } from "@jcempro/assinaturas";
import { lerCorpo as lerCorpo2 } from "@jcempro/assinaturas/validacao";
import { base64url as base64url2, createLocalJWKSet, jwtVerify } from "jose";

// src/publicacao.mjs
import { compactVerify, base64url } from "jose";
import { lerCorpo } from "@jcempro/assinaturas/validacao";
function exigir3(ok) {
  if (!ok) throw Error("Configura\xE7\xE3o p\xFAblica n\xE3o confirmada.");
}
async function resumo(bytes) {
  return base64url.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
  );
}
function leitorConfiguracao(opcoes, transporte = fetch, relogio = Date.now) {
  semPrazoLocal(opcoes);
  const { base, produto, cliente, raiz, minima, ambiente = "teste" } = opcoes;
  exigir3(
    (ambiente === "teste" || ambiente === "producao" && base === "https://id.guinalz.com") && new URL(base).origin === base && base.startsWith("https://") && [produto, cliente].every(
      (x) => typeof x === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(x)
    ) && Number.isSafeInteger(minima) && minima >= 1 && raiz?.type === "public" && raiz.algorithm.namedCurve === "P-256"
  );
  const url = base + "/guinalzid/" + ambiente + "/" + produto + "/" + cliente + "/";
  let ultima, carregando;
  async function obter(caminho) {
    const r = await transporte(url + caminho, {
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(1e4)
    });
    exigir3(r.ok);
    return lerCorpo(r, 65536);
  }
  async function carregar() {
    const { jws } = await obter("manifesto.json");
    const { payload, protectedHeader } = await compactVerify(jws, raiz, {
      algorithms: ["ES256"]
    });
    exigir3(protectedHeader.typ === "guinalzid-config+jws");
    const m = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(payload)
    );
    exigir3(
      m.base === base && m.ambiente === ambiente && m.produto === produto && m.cliente === cliente && Number.isSafeInteger(m.revisao) && m.revisao >= (ultima?.revisao ?? minima) && Number.isSafeInteger(m.inicio) && Number.isSafeInteger(m.fim) && m.inicio <= relogio() && relogio() < m.fim
    );
    if (m.revisao === ultima?.revisao) {
      exigir3(
        m.hash === ultima.hash && m.fim === ultima.fim && m.inicio === ultima.inicio
      );
      return;
    }
    const { dados } = await obter(m.revisao + "/config.json");
    exigir3(
      typeof dados === "string" && await resumo(new TextEncoder().encode(dados)) === m.hash
    );
    const cfg = JSON.parse(dados);
    exigir3(
      cfg.produto === produto && cfg.cliente === cliente && cfg.ambiente === ambiente && relogio() < m.fim
    );
    ultima = { ...m, cfg };
  }
  return async () => {
    let contingencia = false;
    try {
      carregando ??= carregar().finally(() => {
        carregando = void 0;
      });
      await carregando;
    } catch {
      contingencia = true;
    }
    exigir3(ultima && ultima.inicio <= relogio() && relogio() < ultima.fim);
    semPrazoLocal(ultima.cfg);
    return {
      config: structuredClone(ultima.cfg),
      revisao: ultima.revisao,
      contingencia
    };
  };
}

// src/aviso.mjs
function avisoEssencial({
  produto,
  revisao,
  sessao,
  armazenamento,
  alterar
}) {
  if (typeof produto !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(produto) || !Number.isSafeInteger(revisao) || revisao < 1 || typeof alterar !== "function")
    throw Error("Aviso essencial inv\xE1lido.");
  const chave = "guinalzid:aviso:" + produto + (sessao ? ":aba" : ":livre");
  let store = armazenamento;
  if (store === void 0) {
    try {
      store = sessao ? globalThis.sessionStorage : globalThis.localStorage;
    } catch {
      store = null;
    }
  }
  let memoria = false, oculto = false, encerrado = false, retirado = false;
  const eventos = new AbortController();
  function escopo() {
    if (!sessao) return "livre";
    return sessao.perfil() ? sessao.escopoLocal() : null;
  }
  function valido() {
    const perfil = escopo();
    if (encerrado || !perfil || retirado) return false;
    if (memoria) return true;
    try {
      const r = JSON.parse(store.getItem(chave));
      return r?.perfil === perfil && r.revisao === revisao && Number.isSafeInteger(r.inicio) && r.inicio <= Date.now() && Date.now() - r.inicio < 400 * 864e5;
    } catch {
      return false;
    }
  }
  function conferir() {
    const aceito = !oculto && valido();
    const estado = Object.freeze({ aceito, transitorio: aceito && memoria });
    alterar(estado);
    return estado;
  }
  function retirar() {
    retirado = true;
    memoria = false;
    try {
      store.removeItem(chave);
    } catch {
    }
    return conferir();
  }
  function aceitar() {
    const perfil = escopo();
    if (encerrado || oculto || !perfil) throw Error("Acesso indispon\xEDvel.");
    memoria = false;
    retirado = false;
    try {
      store.setItem(
        chave,
        JSON.stringify({ perfil, revisao, inicio: Date.now() })
      );
    } catch {
      memoria = true;
    }
    if (!valido()) memoria = true;
    return conferir();
  }
  const ouvir = (alvo, tipo, fn) => alvo?.addEventListener?.(tipo, fn, { signal: eventos.signal });
  ouvir(globalThis, "storage", (e) => {
    if (e.key === null || e.key === chave) conferir();
  });
  ouvir(globalThis, "pagehide", () => {
    oculto = true;
    conferir();
  });
  ouvir(globalThis, "pageshow", () => {
    oculto = false;
    conferir();
  });
  ouvir(globalThis.document, "visibilitychange", () => {
    if (!document.hidden) conferir();
  });
  const cancelar = sessao?.observar((perfil) => {
    memoria = false;
    if (!perfil) retirar();
    else {
      retirado = false;
      conferir();
    }
  });
  if (!sessao) conferir();
  return Object.freeze({
    aceitar,
    retirar,
    conferir,
    encerrar() {
      encerrado = true;
      eventos.abort();
      cancelar?.();
      conferir();
    }
  });
}

// src/marca.mjs
var simbolo = {
  "viewBox": "0 0 112 112",
  "partes": [
    [
      "#1F67B0",
      "M100 33 80 42C75 33 66 28 56 28C40 28 28 40 28 56C28 71 39 83 53 84L70 67H45L55 48H106V64L64 106H56C27 106 6 85 6 56C6 28 27 6 56 6C76 6 92 16 100 33Z"
    ],
    [
      "#FF7518",
      "M106 76V96Q106 106 96 106H76L106 76Z"
    ]
  ]
};

// src/painel.mjs
function iconeGuinalz() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", simbolo.viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "32");
  svg.setAttribute("height", "32");
  svg.style.cssText = "vertical-align:middle;margin-right:.5rem;background:white;border-radius:6px;padding:3px";
  for (const [cor, curva] of simbolo.partes) {
    const parte = document.createElementNS(ns, "path");
    parte.setAttribute("fill", cor);
    parte.setAttribute("d", curva);
    svg.append(parte);
  }
  return svg;
}
async function montarIndicacoes(produto, alvo, adotar2) {
  const r = await fetch("/__guinalzid/config.json", {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(5e3)
  });
  if (!r.ok) throw Error("configuracao");
  const cfg = await r.json();
  if (cfg.ambiente !== "teste" || cfg.produto !== produto || cfg.indicacoes !== true || cfg.retorno !== location.origin + "/")
    throw Error("perfil");
  const sp = await adotar2(cfg);
  const painel = document.createElement("section");
  painel.id = "convites-guinalzid";
  painel.setAttribute("aria-label", "Convites de teste");
  painel.style.cssText = "margin:1rem auto;padding:1rem;border:1px solid currentColor;border-radius:12px;max-width:68rem;overflow-wrap:anywhere";
  const titulo = document.createElement("h2"), texto = document.createElement("p"), acoes = document.createElement("div"), msg = document.createElement("p");
  titulo.textContent = "Convites \xB7 homologa\xE7\xE3o";
  titulo.prepend(iconeGuinalz());
  msg.setAttribute("role", "status");
  acoes.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:.6rem";
  painel.append(titulo, texto, acoes, msg);
  alvo.prepend(painel);
  let revisao = 0;
  const opcao = () => ({ chave: crypto.randomUUID() });
  const falha = "N\xE3o foi poss\xEDvel confirmar a opera\xE7\xE3o. Atualize o estado antes de tentar de novo. O c\xE1lculo continua dispon\xEDvel.";
  function botao(rotulo, acao) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = rotulo;
    b.onclick = async () => {
      const v = revisao;
      for (const x of acoes.querySelectorAll("button")) x.disabled = true;
      try {
        await acao();
      } catch {
        if (v === revisao) msg.textContent = falha;
      } finally {
        if (v === revisao)
          for (const x of acoes.querySelectorAll("button")) x.disabled = false;
      }
    };
    acoes.append(b);
  }
  function recebeu(r2) {
    if (r2.tipo !== "sucesso") throw Error("operacao");
    return r2.dados;
  }
  function desenhar() {
    const v = ++revisao;
    acoes.replaceChildren();
    msg.replaceChildren();
    if (!sp.perfil()) {
      texto.textContent = sp.temConvite() ? "Voc\xEA recebeu um convite. Entre para decidir se quer participar. Salve seu trabalho antes de sair desta p\xE1gina." : "A participa\xE7\xE3o \xE9 opcional. Salve seu trabalho antes de entrar. O acesso gratuito continua dispon\xEDvel.";
      botao("Entrar com GuinalzID", async () => {
        location.assign(await sp.entrar());
      });
      if (sp.temConvite())
        botao("Recusar convite", () => {
          sp.recusarConvite();
          desenhar();
        });
      return;
    }
    texto.textContent = "Conta conectada. Consulte o estado dos convites.";
    botao("Atualizar pontos", atualizar);
    botao("Sair do GuinalzID", () => sp.sair({ revogar: true }));
    async function atualizar() {
      const dados = recebeu(await sp.consultarIndicacoes());
      if (v !== revisao) return;
      desenhar();
      const epoca = revisao;
      const { estado, ativa, politica, pontos } = dados;
      const situacao = {
        ausente: "Sem participa\xE7\xE3o.",
        aceita: "Convite aceito. Aguardando a primeira utiliza\xE7\xE3o.",
        pontuada: "Primeira utiliza\xE7\xE3o registrada.",
        retirada: "Participa\xE7\xE3o retirada.",
        renovar: "Reveja os termos do convite original."
      };
      texto.textContent = "Seus pontos: " + pontos + ". " + situacao[estado] + (ativa ? "" : " Campanha pausada.");
      if (ativa) {
        botao("Gerar meu link", async () => {
          const { url } = recebeu(await sp.criarConvite(opcao()));
          if (epoca !== revisao) return;
          const a = document.createElement("a");
          a.href = url;
          a.textContent = url;
          msg.replaceChildren(
            "Informe que voc\xEA recebe um ponto pelo primeiro uso. ",
            a
          );
        });
      }
      if (ativa && sp.temConvite() && ["ausente", "renovar"].includes(estado)) {
        texto.append(
          " Pol\xEDtica " + politica + ". Ao aceitar, o primeiro c\xE1lculo conclu\xEDdo dar\xE1 um ponto a quem convidou. Seus dados de c\xE1lculo ficam no dispositivo. O limite por titular e produto vale tamb\xE9m ap\xF3s retirada."
        );
        botao("Aceitar convite", async () => {
          recebeu(
            await sp.aceitarIndicacao(
              { politica, consentimento: true },
              opcao()
            )
          );
          if (epoca === revisao) await recarregar();
        });
        botao("Recusar convite", () => {
          sp.recusarConvite();
          return recarregar();
        });
      }
      if (["aceita", "pontuada", "renovar"].includes(estado)) {
        botao("Retirar participa\xE7\xE3o", async () => {
          if (!confirm(
            "Retirar o ponto e encerrar a participa\xE7\xE3o neste produto? Voc\xEA n\xE3o poder\xE1 aceitar outro convite."
          ))
            return;
          recebeu(await sp.retirarIndicacao(opcao()));
          if (epoca === revisao) await recarregar();
        });
      }
    }
    recarregar = atualizar;
  }
  let recarregar;
  document.addEventListener("guinalzid:uso", () => sp.notificarPrimeiroUso());
  sp.observar(desenhar);
  if (sp.perfil())
    await recarregar().catch(() => {
      if (sp.perfil()) msg.textContent = falha;
    });
}

// src/index.mjs
var segredo = () => base64url2.encode(crypto.getRandomValues(new Uint8Array(32)));
function exigir4(ok) {
  if (!ok) throw Error("Direito ou sess\xE3o n\xE3o confirmado. Tente novamente.");
}
var id2 = /^[a-z][a-z0-9-]{0,63}$/;
var resumo2 = async (...dados) => base64url2.encode(new Uint8Array(
  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(dados)))
));
var operacaoValida = (v) => typeof v === "string" && v.length > 0 && v.length <= 256;
var semConfirmacao = (token) => !("guinalz_confirmacao" in token || "guinalz_confirmacao_ate" in token);
function iniciar(config, armazenamento) {
  semPrazoLocal(config);
  if (armazenamento === void 0) {
    try {
      armazenamento = globalThis.sessionStorage;
    } catch {
      armazenamento = null;
    }
  }
  const habilitada = config.indicacoes === true;
  const escopo = habilitada ? "openid direitos indicacoes" : "openid direitos";
  const formatoConvite = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
  let convite, restauro, participante = false, sequencia = 0;
  if (habilitada && globalThis.location?.hash.startsWith("#i=")) {
    const codigo = location.hash.slice(3);
    if (formatoConvite.test(codigo)) {
      convite = codigo;
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search
      );
    }
  }
  function acompanhar(r, ordem) {
    if (ordem === sequencia && r.tipo === "sucesso") {
      participante = r.dados.estado === "aceita" && r.dados.ativa !== false;
      if (!["ausente", "renovar"].includes(r.dados.estado)) convite = void 0;
    }
    return r;
  }
  function verificarIndicacao() {
    exigir4(habilitada && atual());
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
      const cliente2 = sdk;
      void restauro.then(() => {
        if (cliente2 === sdk && atual() && participante)
          cliente2.notificarPrimeiroUso();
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
    chaves
  } = structuredClone(config);
  const url = new URL(retorno);
  exigir4(
    (ambiente === "teste" || perfilOperacional(config)) && [cliente, produto].every((x) => typeof x === "string" && id2.test(x)) && url.href === retorno && !url.search && !url.hash && !url.username && !url.password
  );
  const origens = [emissor, api, portal, url.origin];
  exigir4(
    new Set(origens).size === (ambiente === "producao" ? 2 : 4) && origens.every((u) => new URL(u).origin === u && u.startsWith("https://"))
  );
  exigir4(!globalThis.location || location.origin === url.origin);
  exigir4(
    recursos && typeof recursos === "object" && !Array.isArray(recursos) && Object.entries(recursos).every(
      ([a, r]) => id2.test(a) && typeof r === "string" && id2.test(r)
    )
  );
  exigir4(
    chaves.keys.length && chaves.keys.every((k) => k.kty === "RSA" && !k.d && !k.p && !k.q)
  );
  const resolver = createLocalJWKSet(chaves), chave = JSON.stringify([emissor, cliente, produto, ambiente, retorno]);
  let sessaoId;
  let versao = 0, token, perfil, controle = new AbortController(), sdk;
  const ouvintes = /* @__PURE__ */ new Set();
  let timer, canal;
  function limparObservacao() {
    clearTimeout(timer);
    canal?.close();
    canal = void 0;
  }
  function atual() {
    return perfil && perfil.fim > Date.now() ? perfil : null;
  }
  function avisar() {
    for (const fn of ouvintes)
      try {
        fn(atual());
      } catch {
      }
  }
  function trocar() {
    limparObservacao();
    versao++;
    sequencia++;
    participante = false;
    restauro = void 0;
    controle.abort();
    sdk?.encerrar();
    controle = new AbortController();
    sessaoId = token = perfil = void 0;
    sdk = criarCliente({
      baseUrl: api,
      produto,
      obterToken: async () => atual() ? token : null
    });
    avisar();
  }
  trocar();
  async function preparar(confirmacao) {
    if (!confirmacao) trocar();
    const v = versao, state = segredo(), nonce = confirmacao?.nonce ?? segredo(), verificador = segredo();
    const challenge = base64url2.encode(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(verificador)
        )
      )
    );
    exigir4(v === versao);
    exigir4(armazenamento);
    armazenamento.setItem(
      chave,
      JSON.stringify({
        state,
        nonce,
        verificador,
        convite,
        confirmacao,
        fim: Date.now() + 3e5
      })
    );
    const q = new URLSearchParams({
      response_type: "code",
      scope: escopo,
      client_id: cliente,
      redirect_uri: retorno,
      code_challenge_method: "S256",
      code_challenge: challenge,
      state,
      nonce
    });
    if (confirmacao) q.set("guinalz_confirmacao", confirmacao.modo);
    return emissor + "/authorize?" + q;
  }
  async function entrar(opcoes = {}) {
    semPrazoLocal(opcoes);
    exigir4(!("guinalz_confirmacao" in opcoes || "nova" in opcoes));
    return preparar();
  }
  async function solicitarConfirmacao(operacao, opcoes = {}) {
    const p = atual(), v = versao;
    exigir4(ambiente === "producao" && p && sessaoId && operacaoValida(operacao));
    exigir4(opcoes && typeof opcoes === "object" && !Array.isArray(opcoes));
    semPrazoLocal(opcoes);
    exigir4(Reflect.ownKeys(opcoes).every((k) => k === "nova"));
    const { nova = false } = opcoes;
    exigir4(typeof nova === "boolean");
    const modo = nova ? "nova" : "1";
    const inicio = Math.floor(Date.now() / 1e3);
    const sal = segredo();
    const par = await resumo2(sal, p.sujeito, sessaoId);
    const nonce = await resumo2(sal, cliente, par, operacao, modo, inicio);
    exigir4(v === versao && p === atual());
    return preparar({ nonce, modo, inicio, sal, par });
  }
  async function confirmarAcao(operacao, opcoes) {
    const destino = await solicitarConfirmacao(operacao, opcoes);
    globalThis.location.assign(destino);
  }
  async function consumir(href, operacao) {
    const u = new URL(href), q = u.searchParams;
    exigir4(
      !u.hash && !u.username && !u.password && u.origin + u.pathname === retorno
    );
    if (globalThis.location?.href === href)
      history.replaceState(null, "", retorno);
    exigir4(armazenamento);
    const t = JSON.parse(armazenamento.getItem(chave));
    armazenamento.removeItem(chave);
    exigir4(
      t && Number.isSafeInteger(t.fim) && t.fim > Date.now() && q.size === 3 && [t.state, t.nonce, t.verificador].every((x) => typeof x === "string" && /^[A-Za-z0-9_-]{43}$/.test(x)) && ["iss", "state", "code"].every((k) => q.getAll(k).length === 1) && !q.has("error") && q.get("iss") === emissor && q.get("state") === t.state && q.get("code")
    );
    const versaoInicial = versao;
    const confirmacao = t.confirmacao;
    exigir4(Boolean(confirmacao) === (operacao !== void 0));
    if (confirmacao) {
      const { sal, par, modo, inicio } = confirmacao;
      semPrazoLocal(confirmacao);
      exigir4(operacaoValida(operacao) && (modo === "1" || modo === "nova") && Number.isSafeInteger(inicio) && inicio > 0 && await resumo2(sal, cliente, par, operacao, modo, inicio) === t.nonce);
    }
    exigir4(versaoInicial === versao);
    trocar();
    const v = versao;
    const r = await fetch(emissor + "/token", {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.any([controle.signal, AbortSignal.timeout(1e4)]),
      body: new URLSearchParams({
        code: q.get("code"),
        grant_type: "authorization_code",
        client_id: cliente,
        redirect_uri: retorno,
        code_verifier: t.verificador
      })
    });
    exigir4(r.ok && r.headers.get("cache-control")?.includes("no-store"));
    const dados = await lerCorpo2(r, 65536);
    exigir4(dados.token_type === "Bearer" && dados.scope === escopo);
    const verificar = (jwt, typ, audience) => jwtVerify(jwt, resolver, {
      typ,
      issuer: emissor,
      audience,
      algorithms: ["RS256"],
      maxTokenAge: 300,
      requiredClaims: ["iat", "exp", "sid", "sub", "jti"]
    });
    const [{ payload: b }, { payload: a }] = await Promise.all([
      verificar(dados.id_token, "JWT", cliente),
      verificar(dados.access_token, "at+jwt", api)
    ]);
    exigir4(
      b.nonce === t.nonce && b.aud === cliente && (b.azp === void 0 || b.azp === cliente) && (b.client_id === void 0 || b.client_id === cliente) && a.aud === api && a.client_id === cliente && a.produto === produto && a.ambiente === ambiente && a.perfil === "aplicativo" && a.scope === escopo && semConfirmacao(a) && [a, b].every(
        (x) => !("guinalz_max_age" in x || "max_age" in x || "maxAge" in x) && Number.isSafeInteger(x.iat) && Number.isSafeInteger(x.exp) && x.exp > x.iat && x.exp - x.iat <= 300
      ) && typeof a.sub === "string" && a.sub && a.sub === b.sub && typeof a.sid === "string" && a.sid && a.sid === b.sid && v === versao
    );
    let prova;
    if (confirmacao) {
      const { auth_time: autenticacao, guinalz_confirmacao_ate: ate } = b;
      exigir4(b.guinalz_confirmacao === confirmacao.modo && Number.isSafeInteger(autenticacao) && autenticacao > 0 && autenticacao <= b.iat && autenticacao <= a.iat && (a.auth_time === void 0 || a.auth_time === autenticacao) && (confirmacao.modo !== "nova" || autenticacao >= confirmacao.inicio) && Number.isSafeInteger(ate) && Number.isSafeInteger(ate * 1e3) && ate > autenticacao && await resumo2(confirmacao.sal, b.sub, b.sid) === confirmacao.par && v === versao);
      const validoAte = Math.min(b.exp, a.exp, ate) * 1e3;
      exigir4(validoAte > Date.now());
      prova = Object.freeze({
        confirmada: true,
        operacao,
        autenticadoEm: autenticacao * 1e3,
        validoAte
      });
    } else exigir4(semConfirmacao(b));
    sessaoId = b.sid;
    if (habilitada && typeof t.convite === "string" && formatoConvite.test(t.convite))
      convite = t.convite;
    token = dados.access_token;
    perfil = Object.freeze({
      sujeito: b.sub,
      fim: Math.min(a.exp, b.exp) * 1e3
    });
    const restante = perfil.fim - Date.now();
    if (restante <= 0) {
      trocar();
      exigir4(false);
    }
    timer = setTimeout(trocar, restante);
    timer.unref?.();
    if (typeof BroadcastChannel === "function") {
      try {
        const nome = base64url2.encode(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(chave + a.sid)
            )
          )
        );
        if (v === versao) {
          canal = new BroadcastChannel("guinalzid:" + nome);
          canal.unref?.();
          canal.onmessage = ({ data }) => {
            if (data === "revogar" && v === versao) trocar();
          };
        }
      } catch {
      }
    }
    exigir4(v === versao && atual());
    if (habilitada) restauro = consultarIndicacoes().catch(() => {
    });
    avisar();
    exigir4(v === versao && atual() && (!prova || prova.validoAte > Date.now()));
    return prova ?? atual();
  }
  const concluir = (href) => consumir(href);
  async function concluirConfirmacao(href, operacao) {
    exigir4(typeof operacao === "string" && operacao.length > 0);
    return consumir(href, operacao);
  }
  async function sair({ revogar = false } = {}) {
    convite = void 0;
    const anterior = token;
    if (revogar && anterior) {
      try {
        canal?.postMessage("revogar");
      } catch {
      }
    }
    trocar();
    try {
      armazenamento.removeItem(chave);
    } catch {
    }
    if (revogar && anterior) {
      const r = await fetch(emissor + "/revoke", {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(1e4),
        body: new URLSearchParams({ token: anterior, client_id: cliente })
      });
      exigir4(r.ok);
    }
  }
  async function executar(acao, calculo, { sinal } = {}) {
    exigir4(atual() && Object.hasOwn(recursos, acao));
    const v = versao, ativo = () => exigir4(v === versao && atual() && !sinal?.aborted);
    async function conferir() {
      const r = await sdk.consultarDireitos({ sinal });
      ativo();
      exigir4(
        r.tipo === "sucesso" && permite(r.dados, recursos[acao], Date.now())
      );
      return Date.parse(r.dados.validoAte);
    }
    const fim = await conferir();
    ativo();
    const valor = await calculo();
    ativo();
    if (Date.now() >= fim) exigir4(await conferir() > Date.now());
    ativo();
    notificarPrimeiroUso();
    return valor;
  }
  let ultimo, identidade;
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
      exigir4(p && typeof remover === "function");
      const escopo2 = JSON.stringify([chave, p.sujeito]);
      await sair();
      await remover(escopo2);
    },
    escopoLocal() {
      const p = atual();
      exigir4(p);
      return JSON.stringify([chave, p.sujeito]);
    },
    franquia({ rede, gravar = transacao(chave) } = {}) {
      exigir4(habilitarFranquia && atual());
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
      const inicio = atual(), v = versao;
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
            AbortSignal.timeout(15e3)
          ])
        });
        if (!r.ok || !/^application\/json(?:;|$)/i.test(r.headers.get("content-type")))
          return null;
        const { sub, guinalz_perfil: p } = await r.json();
        if (v !== versao || inicio !== atual() || sub !== inicio.sujeito || !p)
          return null;
        const origens2 = {};
        for (const [campo, max] of [
          ["nome", 100],
          ["bio", 500],
          ["foto", 131100]
        ]) {
          if (typeof p[campo] !== "string" || Array.from(p[campo]).length > max)
            return null;
          if (p[campo]) {
            const origem = p.origens?.[campo];
            if (!["google", "microsoft", "yahoo", "facebook", "github", "gravatar"].includes(origem))
              return null;
            origens2[campo] = origem;
          }
        }
        if (p.foto && !/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(
          p.foto
        ))
          return null;
        return Object.freeze({
          nome: p.nome,
          bio: p.bio,
          foto: p.foto,
          origens: Object.freeze(origens2)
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
      convite = void 0;
    },
    consultarIndicacoes,
    async criarConvite(o) {
      verificarIndicacao();
      const r = await sdk.criarConvite(o);
      if (r.tipo === "sucesso")
        exigir4(r.dados.url === url.origin + "/#i=" + r.dados.codigo);
      return r;
    },
    async aceitarIndicacao({ politica, consentimento }, o) {
      verificarIndicacao();
      exigir4(consentimento === true && convite);
      const ordem = ++sequencia;
      return acompanhar(
        await sdk.aceitarIndicacao(
          { politica, consentimento, codigo: convite },
          o
        ),
        ordem
      );
    },
    async retirarIndicacao(o) {
      verificarIndicacao();
      participante = false;
      restauro = void 0;
      const ordem = ++sequencia;
      return acompanhar(await sdk.retirarIndicacao(o), ordem);
    },
    notificarPrimeiroUso,
    declararPrimeiroUso(o) {
      verificarIndicacao();
      return sdk.declararPrimeiroUso(o);
    },
    ...ambiente === "teste" ? { planos: (o) => sdk.listarPlanos(o) } : {},
    direitos: (o) => sdk.consultarDireitos(o),
    abrirPortal(modo = "assinatura") {
      exigir4(
        modalidades.includes(modo) && (modo === "assinatura" || modo === "apoio")
      );
      if (ambiente === "producao")
        return portal + "/assinaturas?" + new URLSearchParams({ produto });
      return portal + "/portal/?" + new URLSearchParams({ produto, modo });
    }
  });
}
async function adotar(config, armazenamento) {
  const sp = iniciar(config, armazenamento);
  if (globalThis.location) {
    const url = new URL(location.href);
    if (url.origin + url.pathname === config.retorno && (url.searchParams.has("code") || url.searchParams.has("error"))) {
      await sp.concluir(url.href);
    }
  }
  return sp;
}
function homologarIndicacoes(produto, alvo) {
  return montarIndicacoes(produto, alvo, adotar);
}
export {
  adotar,
  avisoEssencial,
  cadastro,
  homologarIndicacoes,
  iniciar,
  leitorConfiguracao
};
