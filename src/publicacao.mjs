// GuinalzID · FT-002 · configuração pública assinada, independente do catálogo comercial
import { compactVerify, base64url } from "jose";
import { lerCorpo } from "@jcempro/assinaturas/validacao";
import { semPrazoLocal } from "./cadastro.mjs";

function exigir(ok) {
  if (!ok) throw Error("Configuração pública não confirmada.");
}
export async function resumo(bytes) {
  return base64url.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  );
}

/** A raiz ES256 e o piso de revisão vêm do canal de instalação do consumidor. */
export function leitorConfiguracao(
  opcoes,
  transporte = fetch,
  relogio = Date.now,
) {
  semPrazoLocal(opcoes);
  const { base, produto, cliente, raiz, minima, ambiente = "teste" } = opcoes;
  exigir(
    (ambiente === "teste" ||
      (ambiente === "producao" && base === "https://id.guinalz.com")) &&
      new URL(base).origin === base &&
      base.startsWith("https://") &&
      [produto, cliente].every(
        (x) => typeof x === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(x),
      ) &&
      Number.isSafeInteger(minima) &&
      minima >= 1 &&
      raiz?.type === "public" &&
      raiz.algorithm.namedCurve === "P-256",
  );
  const url =
    base + "/guinalzid/" + ambiente + "/" + produto + "/" + cliente + "/";
  let ultima, carregando;
  async function obter(caminho) {
    const r = await transporte(url + caminho, {
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(10000),
    });
    exigir(r.ok);
    return lerCorpo(r, 65536);
  }
  async function carregar() {
    const { jws } = await obter("manifesto.json");
    const { payload, protectedHeader } = await compactVerify(jws, raiz, {
      algorithms: ["ES256"],
    });
    exigir(protectedHeader.typ === "guinalzid-config+jws");
    const m = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(payload),
    );
    exigir(
      m.base === base &&
        m.ambiente === ambiente &&
        m.produto === produto &&
        m.cliente === cliente &&
        Number.isSafeInteger(m.revisao) &&
        m.revisao >= (ultima?.revisao ?? minima) &&
        Number.isSafeInteger(m.inicio) &&
        Number.isSafeInteger(m.fim) &&
        m.inicio <= relogio() &&
        relogio() < m.fim,
    );
    if (m.revisao === ultima?.revisao) {
      exigir(
        m.hash === ultima.hash &&
          m.fim === ultima.fim &&
          m.inicio === ultima.inicio,
      );
      return;
    }
    const { dados } = await obter(m.revisao + "/config.json");
    exigir(
      typeof dados === "string" &&
        (await resumo(new TextEncoder().encode(dados))) === m.hash,
    );
    const cfg = JSON.parse(dados);
    exigir(
      cfg.produto === produto &&
        cfg.cliente === cliente &&
        cfg.ambiente === ambiente &&
        relogio() < m.fim,
    );
    ultima = { ...m, cfg };
  }
  return async () => {
    let contingencia = false;
    try {
      carregando ??= carregar().finally(() => {
        carregando = undefined;
      });
      await carregando;
    } catch {
      contingencia = true;
    }
    exigir(ultima && ultima.inicio <= relogio() && relogio() < ultima.fim);
    // Um prazo legado assinado não pode causar retorno silencioso à revisão anterior.
    semPrazoLocal(ultima.cfg);
    return {
      config: structuredClone(ultima.cfg),
      revisao: ultima.revisao,
      contingencia,
    };
  };
}
