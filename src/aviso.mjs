/** MPL-2.0 · https://mozilla.org/MPL/2.0/ · JeanCarloEM <jeancarlo@jeancarloem.com>
 * github.com/LucroDeBordo/core · FT-034 · _RCF/evolucao.md
 * Adaptação GuinalzID · FT-002 · LucroDeBordo/lucrodebordo@c4ca7a3 · src/ui/acesso.ts
 */

/** O consumidor mantém o diálogo, o foco e a tela. O aceite não autentica. */
export function avisoEssencial({
  produto,
  revisao,
  sessao,
  armazenamento,
  alterar,
}) {
  if (
    typeof produto !== "string" ||
    !/^[a-z][a-z0-9-]{0,63}$/.test(produto) ||
    !Number.isSafeInteger(revisao) ||
    revisao < 1 ||
    typeof alterar !== "function"
  )
    throw Error("Aviso essencial inválido.");
  const chave = "guinalzid:aviso:" + produto + (sessao ? ":aba" : ":livre");
  let store = armazenamento;
  if (store === undefined) {
    try {
      store = sessao ? globalThis.sessionStorage : globalThis.localStorage;
    } catch {
      store = null;
    }
  }
  let memoria = false,
    oculto = false,
    encerrado = false,
    retirado = false;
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
      return (
        r?.perfil === perfil &&
        r.revisao === revisao &&
        Number.isSafeInteger(r.inicio) &&
        r.inicio <= Date.now() &&
        Date.now() - r.inicio < 400 * 86400000
      );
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
      /* Sempre bloquear o conteúdo desta página. */
    }
    return conferir();
  }
  function aceitar() {
    const perfil = escopo();
    if (encerrado || oculto || !perfil) throw Error("Acesso indisponível.");
    memoria = false;
    retirado = false;
    try {
      store.setItem(
        chave,
        JSON.stringify({ perfil, revisao, inicio: Date.now() }),
      );
    } catch {
      memoria = true;
    }
    if (!valido()) memoria = true;
    return conferir();
  }
  const ouvir = (alvo, tipo, fn) =>
    alvo?.addEventListener?.(tipo, fn, { signal: eventos.signal });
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
    },
  });
}
