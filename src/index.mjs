/* https://github.com/GuinalzID/ServiceProvider · FT-002 · RCF.md · SPDX-License-Identifier: MPL-2.0 */
import { acesso } from "./franquia.ts";
import { transacao } from "./local.mjs";
export { cadastro } from "./cadastro.mjs";
import { criarCliente, permite } from "@jcempro/assinaturas";
import { exigir, iniciarSessao } from "./sessao.mjs";

export function iniciar(config, armazenamento) {
  return iniciarSessao(config, armazenamento, integrar);
}

function integrar({ habilitada, recursos, ambiente, chave, url, habilitarFranquia, atual }) {
  let sdk;
  // O código é público e opaco. Só atravessa o login na transação temporária da aba.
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
  /** Cada operação pede nova decisão. A expiração em voo só repete a leitura. */
  async function executar(acao, calculo, { sinal } = {}) {
    exigir(atual() && Object.hasOwn(recursos, acao));
    const v = sdk,
      ativo = () => exigir(v === sdk && atual() && !sinal?.aborted);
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
  return {
    trocar(opcoes) {
      sequencia++;
      participante = false;
      restauro = undefined;
      sdk?.encerrar();
      sdk = criarCliente(opcoes);
    },
    get convite() { return convite; },
    limparConvite() { convite = undefined; },
    restaurar(codigo) {
      if (!habilitada) return;
      if (typeof codigo === "string" && formatoConvite.test(codigo)) convite = codigo;
      restauro = consultarIndicacoes().catch(() => {});
    },
    api: {
      executar,
      franquia({ rede, gravar = transacao(chave) } = {}) {
        exigir(habilitarFranquia && atual());
        return acesso(identidadeAtual, gravar, rede, url.origin + "/");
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
    },
  };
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
