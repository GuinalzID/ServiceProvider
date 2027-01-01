# ServiceProvider · integração do consumidor

O ServiceProvider é aberto sob MPL-2.0. Cada lançamento funcional aprovado deve passar pelos hooks oficiais de release e incluir somente os módulos ESM abertos, licença, hashes do SDK externo, notas e documentação. Construir a partir das fontes públicas selecionadas, preservar os créditos e conferir os bytes reconstruídos. Bloquear a entrega em caso de divergência de versão, composição, tag ou integridade. A compilação integrada com o SDK comercial é exclusiva do ensaio privado.

Na FT-002, escolher uma entrada por produto e aba. A completa mantém o SDK comercial externo. A de identidade incorpora jose com sua licença MIT e compartilha a sessão e a confirmação da completa, somente em produção, sem SDK comercial, franquia, indicação ou decisão de acesso.

Na entrada de identidade, `requisitarDireitos` aceita exclusivamente `requisicao` UUID v4, `sinal` opcional e `versao` opcional. Omitir a versão ou informar o número 1 seleciona v1. Somente o número 2 explícito seleciona v2. Recusar versões inválidas ou herdadas antes da rede. Emitir um GET autenticado para `/v1/produtos/{produto}/direitos` ou `/v2/produtos/{produto}/direitos`, sem query, com produto da sessão, origem validada, X-Request-Id e X-Contexto aplicativo. Cancelar na saída, troca de sessão ou interrupção do consumidor. Entregar a Response original, inclusive em 401. Sem consulta automática, repetição, troca de versão após falha, credencial exposta ao aplicativo ou concessão.

O gestor do consumidor mantém a validação, invalidação, frequência e decisão atuais. Em v2, exigir HTTP 200, JSON no-store de até 64 KiB, versão, produto, eco da requisição, revisão, verificação, expiração e recursos conforme HTTP6. Validar estados e origens nos intervalos UTC com início inclusivo e fim exclusivo. Não inferir plano ou periodicidade. A espera por verificação futura é única, cancelável, limitada a 100 ms e ao prazo restante, com revalidação integral da mesma resposta, sem ampliar a validade.

Aplicar o [perfil 1](https://github.com/GuinalzID/RCF-transversal/blob/dev/_RCF/transicao.md) e as seções 4 e 5 do RCF transversal. Configuração pública por produto e ambiente com mapeamento de ação para recurso. Usar somente o SDK v1 produzido por Assinaturas e identificado por versão e integridade, sem compilar o Worker no cliente. Carregar a integração sob demanda, guardar provas em memória, impedir uso cruzado entre sessões. Falha não implica revogação comercial.

Livra.me exige consulta online por operação e revalidação na entrega, sem repetir cálculo. Lucro de Bordo conserva gratuidade, consentimento, isolamento por aba e permanência optativa de até 30 dias. Sem armazenamento, preservar modo público. Não transferir dados locais. Verificar terceiro produto sem editar núcleo.

## Cadastro e isolamento

Usar lista positiva de campos, ambientes separados, chaves públicas versionadas e [publicação assinada](README.md). Um cadastro descreve um cliente, uma origem de retorno e as ações permitidas. Somente a Conta controla a permanência do SSO. A aba mantém tokens em memória. O consumidor limpa a tela antes de remover dados somente do escopo solicitado. Habilitar franquia somente por declaração explícita do prestador. Vincular eventual divulgação à origem validada do produto. Usar o contrato de transação original ou IndexedDB. Abertura gratuita sem login e sem débito permanece disponível. Nenhum fornecedor de prova social está habilitado por padrão.

O prestador declara franquia booleana e modalidades distintas entre gratuito, assinatura e apoio. Cadastro e SDK validam as mesmas capacidades sem inferir oferta pelo identificador. Abrir o portal somente para assinatura ou apoio declarados, mantendo os destinos exatos por cliente. A navegação não concede direitos nem efetiva pagamento.

O aviso essencial é independente da identidade. A escolha deve ser afirmativa, por revisão e perfil. Recusa, retirada ou sessão invalidada ocultam o conteúdo. Na indisponibilidade de armazenamento, aceitar somente até o fim da página, com indicação visível dessa condição. A preferência da aba autenticada não substitui a do acesso livre.

## Primeira utilização declarada

Aplicar [IND1–4 de Assinaturas](https://github.com/GuinalzID/assinaturas/blob/dev/RCF.md) no perfil de teste habilitado. Clientes com indicacoes explicitamente verdadeiro usam o escopo adicional indicacoes. Preservar o escopo dos demais clientes. Exigir consentimento na atribuição. Usar a API v1 somente com a sessão atual e despachar a declaração sem aguardar o retorno. Não enviar dados da operação ou tornar a rede condição do acesso livre.

## Homologação nos consumidores

O painel de teste é optativo, separado do acesso anterior. Vincular o cadastro à origem e ao produto e remover o convite no retorno. Somente o sinal sem conteúdo de uso concluído pode disparar a notificação. Sem rede ou sessão, o cálculo local deve prosseguir.

## Identidade visual da Guinalz

O símbolo e as assinaturas de Guinalz e GuinalzID DEVEM vir da Vértice A em [GuinalzID/marca](https://github.com/GuinalzID/marca/tree/main/oficial). O projeto DEVE fixar a revisão em `marca.json`, conservar a geometria e as cores do manual e usar os arquivos locais sem exigir acesso do visitante ao repositório privado. Estudos e propostas ficam fora do consumo oficial.

Identificar o painel opcional pelo símbolo oficial sem substituir a marca do aplicativo. A documentação DEVE oferecer a assinatura GuinalzID para fundos claros e escuros e acesso ao símbolo. A revisão do símbolo consta de [marca.json](marca.json).

## Federação em leitura · FT-005 e FT-006

Aceitar a origem única https://id.guinalz.com para emissor, audiência, portal e API somente no perfil de produção explicitamente configurado, com chaves públicas próprias. Manter PKCE, validação do par de tokens e consentimento. Preservar o acesso livre e os recursos locais de ambos os produtos. Não permitir contratação, doação ou indicação nesta integração. O perfil de ensaio continua separado.

O perfil producao deste recorte substitui a restrição geral a teste somente para os clientes livrame (https://www.livra.me/) e lucrodebordo (https://lucrodebordo.jcem.pro/), com identificador igual ao produto, retorno exato na raiz e escopo openid direitos. O portal em https://id.guinalz.com/assinaturas oferece revisão sem efeito comercial. Ativar somente com as dependências de produção validadas. A conclusão da homologação não habilita contratação automaticamente.

O produto não implementa vitrine, exibição, seleção, revisão ou gestão de planos. Os comandos normais de assinar e gerenciar levam diretamente a `https://id.guinalz.com/assinaturas?produto=livrame` ou `https://id.guinalz.com/assinaturas?produto=lucrodebordo`, sem dados pessoais, tokens ou sinal de bloqueio. O SP consulta os direitos necessários ao uso do aplicativo. Somente o portal consulta o catálogo e os contratos, informa a restrição na confirmação e impede a conclusão. A regra de contratação é interna ao gestor.

## Apresentação do perfil nos SP · FT-007 e FT-008

A autorização do Gravatar é persistente por titular até revogação. Mediante permissão explícita e revogável por produto em /perfil, os SP herdam o perfil atual por GET /userinfo. A extensão opcional guinalz_perfil contém só nome, bio e foto de exibição, com origem por campo. O produto não recebe o identificador externo, e-mail ou credencial do provedor. Exigir access token de aplicativo, sessão ativa, consentimento, origem e sujeito do cliente exatos. Manter a resposta básica sub sem extensão na ausência de permissão. Não ampliar direitos nem alterar escopos. Nenhum atributo no token ou em cache de servidor.

O SP oferece leitura sob demanda por consultarPerfil({sinal}), separada do estado de autenticação perfil(). Aceitar somente HTTP 200, application/json UTF-8, Cache-Control com no-store e até 144 KiB lidos. Conferir sub com o sujeito autenticado. Cancelar leituras por sinal externo, troca ou saída e descartar respostas tardias. Tratar texto como texto e foto somente como imagem raster limitada. Remover dados da tela ao sair. Revogação e mudanças da fonte afetam a próxima leitura. Falha de apresentação não bloqueia o modo gratuito nem concede direitos.

## Confirmação recente opcional do SP

Somente a Conta define a validade da autenticação. No GET /authorize da mesma aba, o SP autenticado envia guinalz_confirmacao=1 para aceitar autenticação ainda válida sem tela ou guinalz_confirmacao=nova para exigir nova autenticação no provedor. Login comum omite o sinal. Recusar sinal inválido ou repetido, max_age, combinações e opções ou cadastros com maxAge ou max_age. Manter escopo openid direitos, código, PKCE S256, state e retorno HTTPS exato. Vincular nonce ao modo, operação opaca, cliente, titular e sessão.

Exigir sessão ativa, consentimento e ausência de revogação. Se necessário, o IdP conduz uma única autenticação. Não substituir auth_time por emissão ou seleção de conta. Recusa não muda sessão nem direitos. Transportar só código opaco ou erro, state e iss no retorno, sem conteúdo da operação ou credenciais externas. Troca única por POST /token.

Validar assinatura RS256, tempos, finalidade, cliente, sub, sid e nonce. Exigir no ID token da confirmação guinalz_confirmacao idêntico ao modo pedido, auth_time e guinalz_confirmacao_ate inteiros em segundos Unix. Recusar prova ausente, incoerente, expirada ou legada (guinalz_max_age) e campos de confirmação em login comum. Entregar prova congelada com confirmada, operacao, autenticadoEm e validoAte em ms para os dois instantes. Limitar a validade ao menor entre o fim assinado e exp de ambos os tokens. A transação tem prazo técnico próprio.

O consumidor pode exigir maior frescor por autenticadoEm e pedir nova, sem estender a prova. A confirmação não executa ações financeiras, substitui consentimento ou concede direitos. Operações de servidor exigem validação independente no servidor.

## Provedores externos adicionais

O portal pode exibir Microsoft, Yahoo e Facebook em botões individuais, somente após cadastro e habilitação explícitos no serviço privado. Preservar o Google, as contas por emissor e sujeito, o retorno exato HTTPS em /retorno/{provedor}, o consentimento por aplicativo e a contratação bloqueada. Nunca unir contas por nome ou e-mail. Nenhum segredo externo chega ao SP.

O fluxo de código deve vincular provedor, navegador e estado de uso único. Para OIDC usar PKCE S256, nonce, chaves do emissor fixado, assinatura, audiência e datas. Para Facebook usar o código do aplicativo web no serviço privado e obter a identidade do titular pelo canal autenticado da Graph API. Não confiar em dados de identidade vindos da URL. O login comum pode não informar a hora de autenticação. A ação sensível exige prova recente verificável e, se ausente, deve ser recusada. Não usar o instante de emissão ou de retorno como substituto.

Sem cópia de dados de exibição no servidor. Se houver permissão, consultar somente campos públicos disponíveis sob demanda, com prioridade por campo do Gravatar e origem indicada. A indisponibilidade de uma fonte não impede o login. O SDK aceita os identificadores google, microsoft, yahoo e facebook para login e gravatar apenas para perfil.

## Entrada com GitHub e validação por provedor

Aceitar o OAuth App da organização GuinalzID em https://id.guinalz.com/retorno/github. Fluxo web por código, PKCE S256, estado descartável vinculado ao navegador e retorno fixo. Usar o identificador numérico de /user com emissor fixo. Não solicitar escopos privados, e-mail ou repositórios. Não associar por login ou nome. Tratar o perfil público como leitura efêmera e aplicar a prioridade do Gravatar e o consentimento por produto. Sem hora de autenticação comprovada, recusar operações sensíveis. Preservar o bloqueio comercial.

Antes de anunciar um provedor no seletor, permitir ensaio individual com controle privado de acesso e expiração. Exigir as mesmas provas de login e recusar acesso pelos aplicativos durante o ensaio. Não expor segredos em URLs, logs ou HTML. Ativar no seletor apenas após validar o retorno real.
