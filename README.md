# GuinalzID · ServiceProvider

Biblioteca ESM experimental para apps geridos. Integra entrada da Conta à consulta v1 de Assinaturas. Node 24 para construir. Usar `npm ci --ignore-scripts` e `npm run build -- CAMINHO_DO_DIST_SDK` com o SDK 0.1.0-dev.1 de [Assinaturas](https://github.com/GuinalzID/assinaturas/tree/dev). O [arquivo de hashes](config/sdk.json) fixa os dois módulos consumidos. Executar `npm test` após a compilação.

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
