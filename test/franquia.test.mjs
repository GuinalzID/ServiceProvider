// GuinalzID · FT-002 · janelas e reconhecimento de contribuição não financeira
import { test } from "node:test";
import assert from "node:assert/strict";
import { acesso } from "../src/franquia.ts";
function ensaio(rede) {
  let tempo = 100000000,
    perfil = { uid: "a" },
    c;
  const alterar = async (uid, fn) => {
    assert.equal(uid, perfil.uid);
    const [novo, r] = fn(structuredClone(c));
    c = novo;
    return r;
  };
  const s = acesso(
    () => perfil,
    alterar,
    rede,
    "https://produto.example/",
    () => tempo,
  );
  return {
    ...s,
    agora: () => tempo,
    avancar: (ms) => (tempo += ms),
    trocar: () => (perfil = { uid: "a" }),
  };
}
const sinal = new AbortController().signal;
const hora = 3600000;
test("franquia móvel, sucesso único e troca de sessão", async () => {
  const f = ensaio();
  const calc = (id) => f.calcular(async () => ({ estado: "unico" }), sinal, id);
  await f.calcular(async () => ({ estado: "erro" }), sinal);
  await Promise.all([calc("1"), calc("1")]);
  assert.equal((await f.consultar()).restam, 2);
  await calc("2");
  await calc("3");
  await assert.rejects(calc("4"), /esgotada/);
  f.avancar(hora);
  for (const i of ["4", "5", "6"]) await calc(i);
  f.avancar(hora);
  await calc("7");
  await assert.rejects(calc("8"), /esgotada/);
  f.avancar(22 * hora);
  assert.equal((await f.consultar()).restam, 3);
  await assert.rejects(
    f.calcular(async () => {
      f.trocar();
      return { estado: "unico" };
    }, sinal),
  );
  assert.equal((await f.consultar()).restam, 3);
  await assert.rejects(f.emitir());
});
test("desafio de 30 minutos e bônus de 240 h só com prova íntegra e única", async () => {
  const link = "https://rede.example/post",
    rede = {
      origem: "https://rede.example",
      autor: "a",
      midia: "post",
      identificar: () => "1",
    };
  const f = ensaio(rede);
  const post = {
    id: "1",
    url: link,
    publico: true,
    original: true,
    divulgacao: true,
    consumoUnico: true,
    autor: "a",
    midia: "post",
    links: ["https://produto.example/"],
  };
  rede.consultar = async () => post;
  post.texto = (await f.emitir()).texto;
  post.data = f.agora();
  f.avancar(hora / 2);
  await assert.rejects(f.comprovar(link));
  post.texto = (await f.emitir()).texto;
  post.data = f.agora();
  post.publico = false;
  await assert.rejects(f.comprovar(link));
  post.publico = true;
  post.links = ["https://outro.example/"];
  await assert.rejects(f.comprovar(link));
  post.links = ["https://produto.example/"];
  assert.equal((await f.comprovar(link)).ate, f.agora() + 240 * hora);
  await assert.rejects(f.comprovar(link));
  f.avancar(240 * hora);
  assert.equal((await f.consultar()).livre, false);
  post.texto = (await f.emitir()).texto;
  post.data = f.agora();
  await assert.rejects(f.comprovar(link));
});
