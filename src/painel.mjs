/* GuinalzID/ServiceProvider · FT-002 · RCF IND1–4 · somente homologação */
import { simbolo } from "./marca.mjs";

/** FT-004 · Ícone local, sem solicitações à origem privada ou HTML dinâmico. */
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

/** Entrada isolada, servida pelo operador de homologação na origem do aplicativo. */
export async function montarIndicacoes(produto, alvo, adotar) {
  const r = await fetch("/__guinalzid/config.json", {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw Error("configuracao");
  const cfg = await r.json();
  if (
    cfg.ambiente !== "teste" ||
    cfg.produto !== produto ||
    cfg.indicacoes !== true ||
    cfg.retorno !== location.origin + "/"
  )
    throw Error("perfil");
  const sp = await adotar(cfg);
  const painel = document.createElement("section");
  painel.id = "convites-guinalzid";
  painel.setAttribute("aria-label", "Convites de teste");
  painel.style.cssText =
    "margin:1rem auto;padding:1rem;border:1px solid currentColor;border-radius:12px;max-width:68rem;overflow-wrap:anywhere";
  const titulo = document.createElement("h2"),
    texto = document.createElement("p"),
    acoes = document.createElement("div"),
    msg = document.createElement("p");
  titulo.textContent = "Convites · homologação";
  titulo.prepend(iconeGuinalz());
  msg.setAttribute("role", "status");
  acoes.style.cssText =
    "display:flex;flex-wrap:wrap;align-items:center;gap:.6rem";
  painel.append(titulo, texto, acoes, msg);
  alvo.prepend(painel);
  let revisao = 0;
  const opcao = () => ({ chave: crypto.randomUUID() });
  const falha =
    "Não foi possível confirmar a operação. Atualize o estado antes de tentar de novo. O cálculo continua disponível.";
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
  function recebeu(r) {
    if (r.tipo !== "sucesso") throw Error("operacao");
    return r.dados;
  }
  function desenhar() {
    const v = ++revisao;
    acoes.replaceChildren();
    msg.replaceChildren();
    if (!sp.perfil()) {
      texto.textContent = sp.temConvite()
        ? "Você recebeu um convite. Entre para decidir se quer participar. Salve seu trabalho antes de sair desta página."
        : "A participação é opcional. Salve seu trabalho antes de entrar. O acesso gratuito continua disponível.";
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
        ausente: "Sem participação.",
        aceita: "Convite aceito. Aguardando a primeira utilização.",
        pontuada: "Primeira utilização registrada.",
        retirada: "Participação retirada.",
        renovar: "Reveja os termos do convite original.",
      };
      texto.textContent =
        "Seus pontos: " +
        pontos +
        ". " +
        situacao[estado] +
        (ativa ? "" : " Campanha pausada.");
      if (ativa) {
        botao("Gerar meu link", async () => {
          const { url } = recebeu(await sp.criarConvite(opcao()));
          if (epoca !== revisao) return;
          const a = document.createElement("a");
          a.href = url;
          a.textContent = url;
          msg.replaceChildren(
            "Informe que você recebe um ponto pelo primeiro uso. ",
            a,
          );
        });
      }
      if (ativa && sp.temConvite() && ["ausente", "renovar"].includes(estado)) {
        texto.append(
          " Política " +
            politica +
            ". Ao aceitar, o primeiro cálculo concluído dará um ponto a quem convidou. Seus dados de cálculo ficam no dispositivo. O limite por titular e produto vale também após retirada.",
        );
        botao("Aceitar convite", async () => {
          recebeu(
            await sp.aceitarIndicacao(
              { politica, consentimento: true },
              opcao(),
            ),
          );
          if (epoca === revisao) await recarregar();
        });
        botao("Recusar convite", () => {
          sp.recusarConvite();
          return recarregar();
        });
      }
      if (["aceita", "pontuada", "renovar"].includes(estado)) {
        botao("Retirar participação", async () => {
          if (
            !confirm(
              "Retirar o ponto e encerrar a participação neste produto? Você não poderá aceitar outro convite.",
            )
          )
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
