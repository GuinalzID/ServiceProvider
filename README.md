# GuinalzID · ServiceProvider

Biblioteca ESM experimental para apps geridos. Integra entrada da Conta à consulta v1 de Assinaturas. Node 24 para construir. Usar `npm ci --ignore-scripts` e `npm run build -- CAMINHO_DO_DIST_SDK` com o SDK 0.1.0-dev.2 de [Assinaturas](https://github.com/GuinalzID/assinaturas/tree/dev). O [arquivo de hashes](config/sdk.json) fixa os dois módulos consumidos. Executar `npm test` após a compilação.

```js
const { iniciar } = await import("./dist/guinalzid.mjs")
const sp = iniciar(configuracaoPublica)
const destino = await sp.entrar() // após ação do titular
location.assign(destino)
```

Na página de retorno, inicializar com a mesma configuração e chamar `await sp.concluir(location.href)`. Observar mudanças com `sp.observar(fn)`. Chamar `await sp.executar("abrir", calcularLocalmente)` para autorizar a ação. O cálculo não recebe tokens nem vai à rede. Tratar erro mantendo opção gratuita e nova tentativa. A saída `await sp.sair({revogar:true})` limpa a aba antes da revogação do acesso do cliente. Com BroadcastChannel, a revogação também invalida outras abas da mesma origem, cliente e sessão. Sem canal, a próxima consulta protegida verifica revogação no servidor. Encerramento da sessão central é uma ação separada. Abrir o portal por decisão do titular com a URL de `sp.abrirPortal()`. O retorno comercial não concede direitos.

Acrescentar ao [exemplo](config/exemplo.json) o campo `chaves` com JWKS confiável obtido por via independente. Não carregar na abertura gratuita. Sem armazenamento da aba, manter o produto público. A adoção dos clientes reais e do portal com SSO depende de homologação.

[Governança](AGENTS.md) · [Contrato](RCF.md) · [Frentes](handoff.md)

## Autoria, repositório e licença

[GuinalzID/ServiceProvider](https://github.com/GuinalzID/ServiceProvider). Autoria no histórico Git. Licença do produto pendente. A governança Axiotrel mantém MPL-2.0 e os componentes conservam seus avisos de origem.

## Cadastro por produto e instalação

A partir do [exemplo](config/exemplo.json), preencher nome, imagem da mesma origem, retorno HTTPS, provedores, modalidades e mapa de recursos. Manter a API em origem diferente do portal. Usar `node gerar.mjs config/exemplo.json jwks.json` com as chaves públicas confiáveis da Conta. Sem o último argumento o resultado é a configuração pública. Informar `conta` ou `preflight` como argumento final para gerar as entradas dos serviços. Revisar os demais clientes antes de mesclar mapas. Nenhuma saída contém credenciais dos provedores. O cadastro não cria produtos, vínculos, tarifas ou ofertas.

```js
const { adotar } = await import("./dist/guinalzid.mjs")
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
 E --> I{Perfil Livra.me com franquia?}
 I -->|Sim| J[Transação local por titular]
 I -->|Não| K[Sem franquia]
```

## Paridade de uso local

A [franquia](src/franquia.ts) adapta [Livra.me 5e1ef80](https://github.com/livra-me/livra.me/blob/5e1ef803778bcaebe0d7e4c3ddcc54c1b28b4500/src/integracoes/acesso.ts) sob [MPL-2.0](https://mozilla.org/MPL/2.0/). Habilitar somente no cadastro livrame com franquia verdadeira. `sp.franquia().calcular(calculo, sinal, idResolucao)` recebe o cálculo local e o identificador estável da resolução. O débito só ocorre em sucesso único, até três por hora e sete por dia móvel. O adaptador padrão usa IndexedDB. Para manter o histórico anterior, fornecer a transação existente em `gravar` e relacionar o perfil somente após prova do vínculo. Não importar dados silenciosamente. A proteção local não garante unicidade entre dispositivos. Sem adaptador de rede homologado, emitir e comprovar recusam o bônus. O teste sintético cobre o desafio de 30 minutos, prova única e benefício de 240 horas.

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

A prévia 0.1.0-dev.3 exporta `homologarIndicacoes(produto, alvo)` para builds de teste. O [painel](src/painel.mjs) exige cadastro público no caminho /__guinalzid/config.json da mesma origem, sem redirecionamento. Conferir ambiente teste, produto, retorno exato na raiz e opção indicacoes. Usar o módulo compilado como /__guinalzid/guinalzid.mjs em uma origem exclusiva de teste com Referrer-Policy no-referrer. O operador precisa excluir a consulta do callback dos logs. Não usar domínios, segredos ou bancos de produção.

Na página, chamar uma vez para montar no elemento principal. Após o cálculo bem-sucedido, antes de mostrar o resultado, emitir `document.dispatchEvent(new Event("guinalzid:uso"))`. O evento sem conteúdo é uma declaração do aplicativo. O SDK só notifica o gestor na sessão habilitada com aceite. O botão de atualização consulta a situação, inclusive após erro de rede. A retirada invalida o ponto e preserva o limite por titular e produto. O painel é independente da conta anterior e não transfere compras. Reverter servindo o build padrão sem os dois recursos de teste.
