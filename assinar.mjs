// GuinalzID · FT-002 · ferramenta de construção separada do pacote de navegador
import { CompactSign, base64url } from "jose";
import { cadastro, semPrazoLocal } from "./src/cadastro.mjs";

export async function publicacao(entrada, opcoes) {
  semPrazoLocal(opcoes);
  const { base, revisao, inicio, fim, privada } = opcoes;
  const { publica } = cadastro(entrada);
  const { produto, cliente, ambiente } = publica;
  if (!(
    Number.isSafeInteger(revisao) &&
    revisao > 0 &&
    Number.isSafeInteger(inicio) &&
    Number.isSafeInteger(fim) &&
    inicio < fim &&
    new URL(base).origin === base &&
    base.startsWith("https://")
  ))
    throw Error("Referência inválida");
  const dados = JSON.stringify(publica);
  const bytes = new TextEncoder();
  const hash = base64url.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.encode(dados))),
  );
  const jws = await new CompactSign(
    bytes.encode(
      JSON.stringify({
        base,
        produto,
        cliente,
        ambiente,
        revisao,
        inicio,
        fim,
        hash,
      }),
    ),
  )
    .setProtectedHeader({ alg: "ES256", typ: "guinalzid-config+jws" })
    .sign(privada);
  const pasta = "guinalzid/teste/" + produto + "/" + cliente + "/";
  const arquivos = [
    [pasta + revisao + "/config.json", JSON.stringify({ dados })],
    [pasta + "manifesto.json", JSON.stringify({ jws })],
  ];
  if (arquivos.some(([, s]) => bytes.encode(s).length > 65536))
    throw Error("Publicação excede o leitor");
  return arquivos;
}
