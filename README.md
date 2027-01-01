# GuinalzID · ServiceProvider

<a href="guinalz/simbolo-cor.svg">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="guinalz/guinalzid-inversa.svg">
    <img alt="GuinalzID" src="guinalz/guinalzid-cor.svg" width="180">
  </picture>
</a>

[Identidade oficial](https://github.com/GuinalzID/marca#consumo-nos-projetos) · [Revisão adotada](marca.json)

Biblioteca ESM para integrar o login do GuinalzID e a consulta de direitos nos aplicativos. Escolha uma entrada da [release 0.2.0](https://github.com/GuinalzID/ServiceProvider/releases/tag/v0.2.0) ou compile com Node 24 conforme [Distribuição e conferência](#distribuição-e-conferência). Use uma única instância por produto e aba, carregada sob demanda.

- `guinalzid-identidade.mjs` exporta somente `iniciar`. Inclui jose 6.3.1 com a licença MIT e funciona diretamente no navegador, sem dependências externas. Use a configuração de produção com JWKS verificado, sem franquia ou indicações. Mantém login, confirmação, perfil, observação, saída, revogação e abertura do portal.
- `guinalzid.mjs` mantém a API completa, incluindo `direitos` e `executar`. Configure as três dependências externas autorizadas antes de importar. O exemplo abaixo usa esta entrada.

```js
const { iniciar } = await import("./dist/publico/guinalzid.mjs")
const sp = iniciar(configuracaoPublica)
const destino = await sp.entrar() // após ação do titular
location.assign(destino)
```

Na página de retorno, inicializar com a mesma configuração e chamar `await sp.concluir(location.href)`. Observar mudanças com `sp.observar(fn)`. Chamar `await sp.executar("abrir", calcularLocalmente)` para autorizar a ação. O cálculo não recebe tokens nem vai à rede. Tratar erro mantendo opção gratuita e nova tentativa. A saída `await sp.sair({revogar:true})` limpa a aba antes da revogação do acesso do cliente. Com BroadcastChannel, a revogação também invalida outras abas da mesma origem, cliente e sessão. Sem canal, a próxima consulta protegida verifica revogação no servidor. Encerramento da sessão central é uma ação separada. Abrir o portal por decisão do titular com a URL de `sp.abrirPortal()`. O retorno comercial não concede direitos.

Acrescentar ao [exemplo](config/exemplo.json) o campo `chaves` com JWKS confiável obtido por via independente. Não carregar na abertura gratuita. Sem armazenamento da aba, manter o produto público. A adoção dos clientes reais e do portal com SSO depende de homologação.

[Governança](AGENTS.md) · [Contrato](RCF.md) · [Frentes](handoff.md)

## Autoria, repositório e licença

[GuinalzID/ServiceProvider](https://github.com/GuinalzID/ServiceProvider). Autoria no histórico Git. Código aberto sob [MPL-2.0](LICENSE). As adaptações de Livra.me e Lucro de Bordo preservam os créditos de origem. A licença deste repositório não abrange o SDK comercial externo.

## Distribuição e conferência

Com Node 24, executar `npm ci --ignore-scripts`, `npm run build:publico` e `npm run test:publico`. O módulo público em `dist/publico/guinalzid.mjs` requer um empacotador ou mapa de importações. Resolver `jose` na versão 6.3.1, `@jcempro/assinaturas` com `index.js` e `@jcempro/assinaturas/validacao` com `validacao.js` do SDK autorizado de Assinaturas 0.1.0-dev.3. Ao obter o ESM da release, confira o SHA-256 do anexo e coloque-o no caminho usado pelo aplicativo. Atualize o hash fixado pelo consumidor somente após verificar a nova versão. Conferir os hashes SHA-256 de `index.js` e `validacao.js` com [sdk.json](config/sdk.json) antes de usá-los. Para o ensaio privado com as entradas autorizadas, executar `npm run build -- CAMINHO_DO_DIST_SDK` e `npm test`. O módulo local em `dist/guinalzid.mjs` inclui as dependências e deve ficar fora da distribuição.

A versão 0.1.2 preserva os dois módulos ESM da 0.1.1. Para adotar a correção de leitura de direitos na entrada completa, atualize a dependência externa autorizada e confira os dois arquivos com o `sdk.json` da mesma release. Quando a resposta chega pouco antes de `verificadoEm`, o leitor pode aguardar uma única vez, por até 100 ms, com cancelamento. Ele revalida a mesma resposta e preserva `validoAte`. A entrada autônoma mantém a validação de direitos no aplicativo.

Cada lançamento funcional aprovado usa o fluxo oficial de release. Ensaiar com `npm run release -- 0.2.0 --primary main --dry-run`, substituindo a versão pelo próximo lançamento. O [hook](.ia.rules/hooks/release.js) verifica a seleção, executa os testes públicos e recompila os módulos para comparar os bytes. Os anexos são os dois módulos públicos, a licença, os hashes do SDK, as notas e a documentação. O [workflow](.github/workflows/release.yml) exige o marcador isolado na ponta de dev, valida a tag e os anexos antes da convergência das branches. Uma versão de desenvolvimento montada localmente não autoriza publicação, promoção nem implantação.

### Entrada autônoma de identidade

Confira a integridade do anexo `guinalzid-identidade.mjs` no build e preserve o aviso de licença ao empacotar. Use `const { iniciar } = await import("./dist/publico/guinalzid-identidade.mjs")` na abertura da conta. A configuração, o retorno exato, `entrar()`, `concluir(location.href)` e a confirmação sensível seguem o contrato comum.

Se o produto já tem gestor de direitos, mantenha o gatilho, o prazo, a frequência e as validações desse gestor. Somente na chamada existente, use `await sp.requisitarDireitos({ requisicao, sinal })` com o UUID v4 do pedido e um AbortSignal opcional. A entrada autônoma faz um único GET de `/v1/produtos/{produto}/direitos` na origem autenticada, com `X-Contexto: aplicativo` e `X-Request-Id`. O gestor recebe a Response original, confere URL, status, revisão, conteúdo e validade e trata 401 invalidando a sessão. Descarte respostas tardias. A biblioteca não interpreta direitos nessa entrada. Nunca compartilhe tokens entre módulos.

A partir da 0.2.0, para usar o contrato de direitos por recurso, selecione a versão na própria consulta. Use esta chamada somente quando a API v2 e o leitor do aplicativo estiverem disponíveis.

```js
const resposta = await sp.requisitarDireitos({ requisicao, sinal, versao: 2 })
```

Omitir `versao` ou passar o número `1` mantém a v1. O número `2` seleciona `GET /v2/produtos/{produto}/direitos`. Outros valores são recusados. A biblioteca não repete o pedido em outra versão após uma falha.

Na v2, confira HTTP 200, JSON com `Cache-Control: no-store` e limite a leitura a 64 KiB. Valide os campos `versao`, `produto`, `requisicao`, `revisao`, `verificadoEm`, `validoAte` e `recursos`. Confira o estado e os intervalos das origens de cada recurso. O acesso não identifica a periodicidade contratada. Se a verificação estiver até 100 ms no futuro, o leitor pode aguardar uma vez dentro desse limite e do prazo restante, respeitar o cancelamento e revalidar a mesma resposta sem prorrogar a expiração.

## Cadastro por produto e instalação

A partir do [exemplo](config/exemplo.json), preencher nome, imagem da mesma origem, retorno HTTPS, provedores, modalidades e mapa de recursos. No ambiente de teste, manter a API em origem diferente do portal. Para produção, seguir o perfil de federação em leitura. Usar `node gerar.mjs config/exemplo.json jwks.json` com as chaves públicas confiáveis da Conta. Sem o último argumento o resultado é a configuração pública. Informar `conta` ou `preflight` como argumento final para gerar as entradas dos serviços. Revisar os demais clientes antes de mesclar mapas. Nenhuma saída contém credenciais dos provedores. O cadastro não cria produtos, vínculos, tarifas ou ofertas.

```js
const { adotar } = await import("./dist/publico/guinalzid.mjs")
const sp = await adotar(configuracaoPublica)
const cancelar = sp.observar(perfil => mostrarPerfil(perfil))
botaoEntrar.onclick = async () => location.assign(await sp.entrar())
botaoSair.onclick = async () => location.assign(await sp.sairDoSSO())
```

Usar esse mesmo ponto de entrada no retorno. O próprio SDK confere a transação e retira o código da URL. A tela de saída central exige confirmação na Conta. Para limpar apenas a sessão do produto, usar `sp.sair()`. Usar `sp.escopoLocal()` como chave privada de separação do acervo. Limpar a tela quando o observador receber null. Somente após confirmação chamar `sp.apagarDadosLocais(removerPorEscopo)`. A função do produto recebe a chave do acervo anterior depois do encerramento local. Exclusão do titular, remoção de provedor e cancelamento comercial exigem fluxos independentes. Preservar a abertura pública sem armazenamento.

## Publicação estática e rotação

O construtor [assinar.mjs](assinar.mjs) recebe o cadastro completo, base HTTPS, revisão crescente, início e fim UTC em milissegundos e chave privada ES256 exclusiva para configuração. Gravar os pares caminho/conteúdo na ordem retornada. Não sobrescrever revisões. Servir JSON com CORS para as origens autorizadas. A [leitura](src/publicacao.mjs) usa `leitorConfiguracao({base,produto,cliente,raiz,minima})`, com CryptoKey pública independente e piso de revisão fixado pelo instalador. Chamar a função retornada sob demanda. Ela entrega config, revisao e contingencia. O maior número é lembrado pela instância, por isso atualizar o piso na instalação. Publicar as duas chaves de identidade antes de trocar o emissor ativo. Retirar a antiga depois de vencerem as provas. O SDK comercial mantém seu próprio manifesto.

```mermaid
flowchart TD
 A[Cadastro revisado] --> B[Configuração imutável]
 B --> C[Manifesto assinado por último]
 C --> D{Assinatura, revisão, prazo e hash válidos?}
 D -->|Sim| E[Instanciar SDK]
 D -->|Não| F{Revisão anterior vigente?}
 F -->|Sim| G[Indicar contingência]
 G --> E
 F -->|Não| H[Manter modo público]
 E --> I{Prestador habilitou franquia?}
 I -->|Sim| J[Transação local por titular]
 I -->|Não| K[Sem franquia]
```

## Paridade de uso local

A [franquia](src/franquia.ts) adapta [Livra.me 5e1ef80](https://github.com/livra-me/livra.me/blob/5e1ef803778bcaebe0d7e4c3ddcc54c1b28b4500/src/integracoes/acesso.ts) sob [MPL-2.0](https://mozilla.org/MPL/2.0/). O prestador habilita essa função com `franquia: true`. A omissão equivale a `false`. O desafio de divulgação referencia a raiz HTTPS da origem de retorno validada. Descarte desafios pendentes ao mudar de origem ou de texto. `sp.franquia().calcular(calculo, sinal, idResolucao)` recebe o cálculo local e o identificador estável da resolução. O débito só ocorre em sucesso único, até três por hora e sete por dia móvel. O adaptador padrão usa IndexedDB. Para manter o histórico anterior, fornecer a transação existente em `gravar` e relacionar o perfil somente após prova do vínculo. Não importar dados silenciosamente. A proteção local não garante unicidade entre dispositivos. Sem adaptador de rede homologado, emitir e comprovar recusam o bônus. O teste sintético cobre o desafio de 30 minutos, prova única e benefício de 240 horas.

## Aviso essencial sem login obrigatório

O [adaptador de aviso](src/aviso.mjs) preserva a separação entre o aceite de armazenamento e a sessão de [Lucro de Bordo](https://github.com/LucroDeBordo/lucrodebordo/blob/c4ca7a33e9710bfded64b81e3d46568f02484186/src/ui/acesso.ts) sob MPL-2.0. O produto continua responsável pelo texto, foco, confirmação e integração com suas preferências. Chamar `avisoEssencial({produto:"lucrodebordo", revisao:2, alterar})` no perfil livre. Omitir sessao nesse caso. Se o perfil autenticado já estiver autorizado, acrescentar `sessao: sp`. A função alterar recebe aceito e transitorio. Bloquear e ocultar o conteúdo sempre que aceito for falso. Exibir a limitação de duração se transitorio for verdadeiro. Chamar aceitar somente no botão afirmativo, retirar na recusa e encerrar ao desmontar. Não importar automaticamente o recibo da versão anterior.

```mermaid
flowchart LR
 A[Entrada gratuita ou sessão verificada] --> B{Recibo do perfil e revisão?}
 B -->|Sim| C[Mostrar conteúdo]
 B -->|Não| D[Aviso essencial]
 D -->|Recusa| E[Manter bloqueio]
 D -->|Aceite explícito| F{Armazenamento disponível?}
 F -->|Sim| C
 F -->|Não| G[Aceite restrito à página]
 G --> C
 C -->|Saída ou retirada| E
 E --> D
```

## Convite e primeiro uso

A partir da prévia 0.1.0-dev.2, o cadastro aceita `indicacoes: true` por cliente. A opção é desativada por padrão. Configurar [a política de Assinaturas](https://github.com/GuinalzID/assinaturas/blob/dev/docs/operacao/indicacao.md) e o mesmo cliente na Conta. A URL gerada usa a raiz da origem do produto e o fragmento `#i=` seguido do código. Carregar a integração antes de scripts de análise. A captura remove o fragmento e a transação PKCE preserva o convite na própria aba durante o login.

- O indicador chama `await sp.criarConvite({ chave: crypto.randomUUID() })` e compartilha a URL de sucesso com a informação do incentivo.
- Se `sp.temConvite()`, consultar `await sp.consultarIndicacoes()` e exibir os termos da política vigente. Oferecer recusa com `sp.recusarConvite()` e preservar o uso gratuito. Nunca pré-selecionar a participação.
- Após escolha afirmativa, chamar `await sp.aceitarIndicacao({ politica, consentimento: true }, { chave })`. Gerar uma chave UUID por intenção e conservá-la para recuperação. A renovação de política aceita somente o mesmo indicador.
- `sp.executar` notifica automaticamente após sucesso com participação ativa. Para uma função local gratuita, chamar `sp.notificarPrimeiroUso()` sem aguardar, depois de concluir a ação e antes de exibir seu resultado. Não passar argumentos. O SDK evita reenvios na mesma sessão. O servidor mantém a unicidade entre dispositivos e ciclos.
- Consultar o estado para recuperar falhas. A chamada explícita `await sp.declararPrimeiroUso({ chave })` permite acompanhar a resposta. `await sp.retirarIndicacao({ chave })` invalida somente a participação. A operação é definitiva para o produto. O login e os demais direitos permanecem independentes.

## Painel de homologação nos aplicativos

Desde a prévia 0.1.0-dev.3, o módulo exporta `homologarIndicacoes(produto, alvo)` para builds de teste. O [painel](src/painel.mjs) exige cadastro público no caminho /__guinalzid/config.json da mesma origem, sem redirecionamento. Conferir ambiente teste, produto, retorno exato na raiz e opção indicacoes. Usar o módulo compilado como /__guinalzid/guinalzid.mjs em uma origem exclusiva de teste com Referrer-Policy no-referrer. O operador precisa excluir a consulta do callback dos logs. Não usar domínios, segredos ou bancos de produção.

Na página, chamar uma vez para montar no elemento principal. Após o cálculo bem-sucedido, antes de mostrar o resultado, emitir `document.dispatchEvent(new Event("guinalzid:uso"))`. O evento sem conteúdo é uma declaração do aplicativo. O SDK só notifica o gestor na sessão habilitada com aceite. O botão de atualização consulta a situação, inclusive após erro de rede. A retirada invalida o ponto e preserva o limite por titular e produto. O painel é independente da conta anterior e não transfere compras. Reverter servindo o build padrão sem os dois recursos de teste.

## FT-006 · Federação em leitura

Para o perfil `producao`, usar `https://id.guinalz.com` em emissor, api e portal. Em Livra.me, cliente e produto são `livrame` e o retorno é `https://www.livra.me/`. Em Lucro de Bordo, usar `lucrodebordo` e `https://lucrodebordo.jcem.pro/`. Cadastrar as chaves públicas do emissor verificadas pelo canal de instalação. Não incluir indicações. O leitor de manifesto exige seleção explícita de ambiente e assinatura válida, sem recuperação entre ambientes. A ativação com configuração instalada independe de manifesto remoto.

O prestador informa `modalidades` como lista não vazia, sem repetições, com valores entre `gratuito`, `assinatura` e `apoio`. A mesma regra vale para o cadastro e a inicialização direta. Um prestador com `["gratuito", "apoio"]` deve chamar `sp.abrirPortal("apoio")` explicitamente, pois a chamada sem argumento solicita assinatura. Sem oferta comercial, use `["gratuito"]`. A franquia exige habilitação explícita e sessão ativa. O identificador do produto determina o destino confiável, sem escolher modalidades.

Usar a mesma implementação e aba para iniciar e concluir a transação. Ao receber o retorno, remover os parâmetros antes de carregar recursos externos. O SP solicita `openid direitos` e mantém a credencial em memória. Usar `sp.direitos()` para verificar o acesso e `sp.sair({revogar:true})` para revogar. O caminho gratuito permanece disponível. Use `sp.abrirPortal()` para assinatura e `sp.abrirPortal("apoio")` para apoio. O SDK recusa modos ausentes da declaração. Ambos abrem a mesma revisão no portal de produção, com apenas o produto na URL, sem efetivação financeira ou concessão de direitos. Não há método de catálogo para aplicativos de produção. O logotipo e a paleta de cada produto vêm dos manifestos revisados na compilação de GuinalzID/id.

### Perfil autorizado

Use `await sp.consultarPerfil({ sinal })` ao abrir a área de conta. O sinal de cancelamento é opcional. A biblioteca exige HTTP 200, JSON, Cache-Control com no-store e até 144 KiB de corpo. A resposta pode ser nula, inclusive sem permissão em [Minha conta](https://id.guinalz.com/perfil). Para uma resposta válida, use `nome` e `bio` como texto puro e `foto` como src de imagem raster data URI, se disponível. Os campos ausentes são strings vazias. Cada entrada de `origens` identifica gravatar, google, microsoft, yahoo, facebook ou github. Não persistir os dados, enviá-los ao servidor ou usá-los para decidir identidade e acesso. Remover da tela ao fechar, trocar de usuário ou sair. Uma leitura nova reflete alterações no vínculo e nas permissões. Preservar o modo livre quando a consulta não estiver disponível.

## Confirmação opcional antes de uma ação sensível

Somente a Conta define até quando vale a autenticação do GuinalzID. Remova `maxAge` e `max_age` do cadastro, da configuração e das opções antes de migrar. O SDK recusa esses campos mesmo se o valor estiver vazio. Descarte pendências do fluxo antigo.

Com sessão ativa, escolha um identificador aleatório para a operação pendente. Guarde na aba apenas esse identificador e se já pediu renovação. O SDK vincula o modo, a operação, o cliente e a sessão ao nonce. Nenhum dado da ação vai ao provedor.

```js
const chave = "confirmacaoPendente";
async function pedir(sp, operacao, nova = false) {
  try {
    sessionStorage.setItem(chave, JSON.stringify({ operacao, nova }));
    if (nova) await sp.confirmarAcao(operacao, { nova: true });
    else await sp.confirmarAcao(operacao);
  } catch {
    sessionStorage.removeItem(chave);
    mostrarFalha();
  }
}

// No clique do titular, com o cliente autenticado
await pedir(sp, crypto.randomUUID());
```

Para controlar a navegação, use `await sp.solicitarConfirmacao(operacao)` e abra a URL na mesma aba. O GET em `/authorize` leva PKCE S256 e `guinalz_confirmacao=1`. Uma autenticação ainda válida dispensa interação. As duas APIs aceitam `{ nova: true }` para exigir nova autenticação no provedor, com `guinalz_confirmacao=nova`. O login comum omite o sinal.

No retorno registrado (https://www.livra.me/ ou https://lucrodebordo.jcem.pro/), use `iniciar` para tratar a confirmação antes que `adotar` consuma o código como login. Limpe a pendência em caso de abandono e antes de outro login. Use Referrer-Policy no-referrer e permita conexão com o emissor na CSP.

Neste exemplo, o aplicativo exige autenticação há menos de um minuto para revisar a ação. Esse limite é opcional e fica no aplicativo. A função `pedir` acima também deve estar disponível no retorno. Se a prova válida não satisfizer o requisito adicional, solicite uma única renovação.

```js
const pendente = sessionStorage.getItem(chave);
if (pendente && new URL(location.href).searchParams.has("state")) {
  sessionStorage.removeItem(chave);
  try {
    const { operacao, nova } = JSON.parse(pendente);
    const sp = iniciar(configuracaoPublica);
    const prova = await sp.concluirConfirmacao(location.href, operacao);
    const agora = Date.now();
    if (!prova.confirmada || agora >= prova.validoAte) throw Error();
    if (agora - prova.autenticadoEm >= 60_000) {
      if (nova) throw Error();
      await pedir(sp, operacao, true);
    } else {
      retomarRevisao(prova.operacao);
    }
  } catch {
    mostrarFalha();
  }
}
```

Para login comum, use `sp.concluir`. O SDK troca o código uma vez em `POST /token` e verifica as assinaturas, a sessão, o cliente, o nonce e o modo solicitado. O ID token de confirmação traz `guinalz_confirmacao` como string e `auth_time` e `guinalz_confirmacao_ate` em segundos Unix. O SDK recusa `guinalz_max_age`, trocas de modo e autenticação anterior ao pedido de renovação. Mantenha o relógio do dispositivo sincronizado.

A prova é congelada. `autenticadoEm` e `validoAte` usam milissegundos Unix. A prova vence quando atingir o limite assinado pela Conta ou expirar qualquer um dos tokens, o que ocorrer primeiro. O prazo técnico para concluir a transação é independente. Confira a validade no momento do uso e descarte a prova ao trocar de sessão. Falha, recusa ou divergência encerram a tentativa. A confirmação serve à interface. O servidor responsável por uma mutação precisa comprovar a autorização de maneira independente.
