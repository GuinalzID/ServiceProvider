// GuinalzID · FT-002 · projetar só valores públicos e produzir diagnósticos sem conteúdo privado
const id = /^[a-z][a-z0-9-]{0,63}$/;
function exigir(ok, campo) {
  if (!ok) throw Error("Cadastro inválido em " + campo);
}
function endereco(valor, campo, origem = false) {
  let u;
  try {
    u = new URL(valor);
  } catch {
    exigir(false, campo);
  }
  exigir(
    u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      (origem ? u.origin : u.href) === valor,
    campo,
  );
  return u.origin;
}
export function cadastro(d) {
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
    franquia = false,
    modalidades,
    chaves,
  } = d;
  for (const [k, v] of Object.entries({ produto, cliente }))
    exigir(typeof v === "string" && id.test(v), k);
  exigir(typeof nome === "string" && nome.trim() && nome.length <= 80, "nome");
  exigir(ambiente === "teste", "ambiente");
  exigir(
    d.indicacoes === undefined || typeof d.indicacoes === "boolean",
    "indicacoes",
  );
  const opcao = d.indicacoes ? { indicacoes: true } : {};
  const origem = endereco(retorno, "retorno");
  exigir(endereco(marca, "marca") === origem, "marca");
  exigir(
    new Set([
      origem,
      ...Object.entries({ emissor, api, portal }).map(([k, v]) =>
        endereco(v, k, true),
      ),
    ]).size === 4,
    "origens",
  );
  exigir(
    Array.isArray(idps) &&
      idps.length &&
      idps.every((v) => typeof v === "string" && id.test(v)) &&
      new Set(idps).size === idps.length,
    "idps",
  );
  exigir(Number.isInteger(dias) && dias >= 0 && dias <= 30, "dias");
  exigir(
    typeof franquia === "boolean" && (!franquia || produto === "livrame"),
    "franquia",
  );
  exigir(
    Array.isArray(modalidades) &&
      modalidades.length &&
      modalidades.every((m) =>
        ["gratuito", "assinatura", "apoio"].includes(m),
      ) &&
      !(produto === "livrame" && modalidades.includes("apoio")),
    "modalidades",
  );
  exigir(
    recursos &&
      typeof recursos === "object" &&
      !Array.isArray(recursos) &&
      Object.entries(recursos).every(
        ([k, v]) => id.test(k) && typeof v === "string" && id.test(v),
      ),
    "recursos",
  );
  exigir(Array.isArray(chaves?.keys) && chaves.keys.length, "chaves");
  const keys = chaves.keys.map((k) => {
    exigir(
      k?.kty === "RSA" &&
        typeof k.kid === "string" &&
        /^[\w.-]{1,100}$/.test(k.kid) &&
        typeof k.n === "string" &&
        /^[\w-]{342,}$/.test(k.n) &&
        k.e === "AQAB" &&
        !["p", "q", "d", "dp", "dq", "qi", "oth"].some((n) =>
          Object.hasOwn(k, n),
        ) &&
        (!k.alg || k.alg === "RS256") &&
        (!k.use || k.use === "sig"),
      "chaves",
    );
    return { kty: "RSA", kid: k.kid, n: k.n, e: k.e, alg: "RS256", use: "sig" };
  });
  exigir(new Set(keys.map((k) => k.kid)).size === keys.length, "kid");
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
      franquia,
      modalidades: [...modalidades],
      chaves: { keys },
    },
    conta: {
      [cliente]: { ...opcao, nome, produto, retorno, idps: [...idps], dias },
    },
    preflight: { [produto]: [origem] },
  };
}
