# Plano: caderno de projetos, MCP, lembretes e login

> **EXECUTADO** em 26/12/2026, fases 0 a 8 e 10. As pendências de cada fase dependem do dono. Aprovado pelo Felipe em 26/12/2026: aplicação completa, fases 0 a 8, só no computador e na rede de casa. A Fase 10 veio depois, a pedido. A Fase 9, do servidor, fica guardada.

> Funcionalidade nova, que **não existe no protótipo**. Execução fase a fase com a skill `executar-plano-faseado`, com os portões do `CLAUDE.md`.
> **O repositório é público.** O conteúdo real dos projetos do Felipe entra só pelo app, no banco local. Este plano, os testes e os exemplos usam dados inventados.

## Objetivo

1. Guardar no Hortiva ideias e projetos vivos, com ou sem montagem 3D.
2. Deixar o Claude registrar no caderno durante as conversas, por um servidor MCP.
3. Avisar por e-mail quando chegar a data de um próximo passo.
4. Trazer o login do meu-portfolio, no mesmo padrão.
5. Guardar uma cópia de segurança fora do computador, no Backblaze B2, como no meus-cursos.

## Decisões

| # | Pergunta | Decisão |
|---|---|---|
| D1 | Só no computador ou no servidor? | Só no computador, por enquanto (Felipe, 26/12/2026) |
| D2 | Quando entra o login? | Na Fase 6, neste mesmo plano |
| D3 | Lembretes por e-mail agora ou depois? | Neste plano, na Fase 5 |
| D4 | Uma ideia pode existir sem montagem 3D? | Sim: a ideia surge primeiro e o desenho vem depois (Felipe, 26/12/2026) |
| D5 | Qual remetente nos lembretes? | O Felipe cadastra na tela de Configurações, como no meu-portfolio |
| D6 | Backup fora do computador? | Sim, no Backblaze B2, no molde do meus-cursos (Felipe, 26/12/2026) |
| D7 | A faixa entre os tanques é moldada junto? | O app representa os dois casos: bloco único e tanques separados |

### O que muda com a D1

| | Só no computador | No servidor |
|---|---|---|
| Claude Code nesta máquina | grava | grava |
| Chat do Claude, inclusive no celular | não alcança | grava |
| Lembretes | só com o computador ligado | sempre |
| Login, HTTPS e backup | podem esperar | obrigatórios antes de publicar |

O chat do Claude se conecta a partir dos servidores da Anthropic, então exige endereço público com HTTPS na porta 443. Ele aceita um token fixo no cabeçalho `Authorization`, o mesmo formato do MCP do meu-portfolio ([documentação](https://claude.com/docs/connectors/building/authentication)).

**Ordem das fases:** 0 a 8, na sequência. Se um dia for para o servidor, a Fase 9 vem depois.

## O que vem do meu-portfolio

| Parte | O que se aproveita | O que muda no Hortiva |
|---|---|---|
| Login | Keycloak 26.8.0, realm importado no primeiro deploy, `ensure-realm.sh`, `ensure-client.sh`, tema, PKCE e validação do token na API | Usuário e segredos fora do realm versionado; ID fixo do usuário; app aberto sem internet |
| MCP | JSON-RPC por HTTP, token mostrado uma vez e guardado só como hash, escopos, validade, revogação, limites e auditoria | PostgreSQL no lugar do MongoDB, sem espaços de trabalho e com escopos próprios |
| E-mail | Tela de configuração, senha cifrada que nunca volta pela API, senha pedida de novo ao trocar de servidor e e-mail de teste | Credencial própria |
| Backup (do meus-cursos) | Cópia cifrada no Backblaze B2, tela de configuração, histórico das execuções e aviso de falha | PostgreSQL no lugar do MongoDB, sem a VPS |
| Lembretes | Worker que confere a cada 5 minutos | Data por lembrete e registro de enviado ou falhou |

## Fases

### Fase 0: decisões e registro

- [x] Respostas às decisões D1 a D5.
- [x] ADR-007 (caderno fora do JSON da montagem) e ADR-008 (MCP com token próprio e acesso só ao caderno).
- [x] Link para este plano em `docs/PLANO-HORTIVA.md`.

**Pronto quando:** as decisões estão registradas aqui e as duas ADRs, escritas.

> **Feita em 26/12/2026.**

### Fase 1: caderno no backend

O caderno fica em **tabelas próprias**, ligadas ao projeto. O JSON da montagem não muda, e a compatibilidade com o protótipo continua. Restaurar uma versão da montagem não mexe no caderno.

- [x] Situação do projeto: ideia, ativo, parado ou concluído (`EnumSituacaoProjeto`).
- [x] Próximo passo, com texto e data opcional.
- [x] Registros do caderno: anotação, decisão (com o motivo) e link, todos com data e origem (tela ou MCP).
- [x] Mudanças de situação e de próximo passo guardadas no histórico, com o valor anterior.
- [x] Desfazer sem apagar: o registro fica marcado como desfeito; na situação e no próximo passo, o valor anterior volta. Se já houve mudança mais nova, a API recusa e explica.
- [x] Projeto sem montagem: nasce com um documento vazio e válido no contrato atual.
- [x] Link aceita só `http` e `https`; textos com tamanho máximo.
- [x] Projetos atuais entram como "ativo", sem perder nada.
- [x] Rotas do caderno em `/api/projetos/{id}/...` e testes de integração.

**Pronto quando:** um projeto criado como ideia, sem peças, recebe os três tipos de registro, e desfazer funciona em cada um deles.

> **Feita em 26/12/2026.** Backend com 192 testes. Situação e próximo passo ficam em `cadernos`, e o histórico, em `registros_do_caderno`. Dez anotações simultâneas entram todas; duas mudanças simultâneas de situação dão conflito.
>
> - **Rotas:** `POST /api/projetos/ideias`; em `/api/projetos/{id}/caderno`, `GET`, `PUT situacao`, `PUT proximo-passo`, `POST registros` e `POST registros/{registroId}/desfazer`.
> - **Erro novo:** `operacao-recusada` (409), ao desfazer algo já desfeito ou uma mudança que não é a mais nova.

### Fase 2: caderno na tela

- [x] Aba Caderno, com situação, próximo passo, registros por data e o botão de desfazer.
- [x] Lista de projetos com situação e próximo passo, e filtro por situação.
- [x] "Nova ideia", que abre no caderno; a montagem 3D começa quando o Felipe quiser.
- [x] Clonar copia só a montagem; excluir avisa que o caderno vai junto.
- [x] Sem internet, o caderno mostra a última cópia, só para leitura.
- [x] Texto do caderno sempre exibido como texto, nunca como HTML.
- [x] Conferência no Chrome, no computador e em 390 px.

**Pronto quando:** dá para criar uma ideia, registrar nela e ver o próximo passo na lista. A partir daqui, o Felipe já pode cadastrar os projetos dele.

> **Feita em 26/12/2026.** 507 testes do front. Telas conferidas no Chromium, em 1.100 e 390 px e nos temas claro e escuro, com a API simulada.
>
> - **Ao abrir pela lista:** a ideia abre no caderno; os outros projetos, na montagem. Todos têm também o botão "Caderno".
> - **Sem internet:** ficam guardados os 30 últimos cadernos abertos no aparelho.
> - **Celular:** com quatro abas, a barra passa a rolar de lado.
>
> **Pendências:**
> - [ ] Rodar a suíte de ponta a ponta, que ganhou o `caderno.spec.ts` (só quando o Felipe pedir).
> - [ ] Conferir com a API e o banco reais, quando os containers subirem.

### Fase 3: MCP do caderno

| Ferramenta | Escopo |
|---|---|
| `listar_projetos`, `ler_caderno` | `leitura` |
| `criar_ideia`, `acrescentar_registro`, `mudar_situacao`, `definir_proximo_passo` | `caderno` |

- [x] Nenhuma ferramenta exclui, desfaz, mexe na montagem, no catálogo, em usuários ou em configuração. Desfazer é só na tela.
- [x] Token próprio do Hortiva, com validade e revogação, criado em Configurações > Acesso de agentes. Sem escopo marcado, só lê.
- [x] 30 requisições por minuto e 500 chamadas de ferramenta por dia: o limite por minuto é por IP, como no meu-portfolio, e o diário, por token.
- [x] Auditoria de cada chamada, sem o texto gravado.
- [x] Marca "pelo Claude" nos registros vindos do MCP.
- [x] Conferência de `Host` e `Origin`, para um site aberto no navegador não alcançar a API local.
- [x] Guia em `docs/` para ligar o Claude Code, com o token fora do Git.

**Pronto quando:** o Claude Code desta máquina cria uma ideia e acrescenta uma anotação, o Felipe desfaz pela tela, e um token só de leitura não grava.

> **Feita em 26/12/2026.** Backend com 215 testes e front com 510. Guia em `docs/servidor-mcp.md`.
>
> - **Além do planejado:** a conferência de `Host` vale para a API inteira, não só para o MCP.
> - **Ideia criada pelo Claude** já nasce com uma anotação que diz isso, para a origem aparecer no caderno.
>
> **Pendência:**
> - [ ] Ligar o Claude Code desta máquina ao MCP real e repetir o critério de pronto (exige os containers no ar).

### Fase 4: ajustes no tanque de cimento

- [x] Traço editável (1:2, 1:2,5 e 1:3), com cimento, areia e lista de compras recalculados.
- [x] Tanques já salvos continuam em 1:3, para nenhum projeto mudar sozinho. O padrão das peças novas depende da conferência do traço em fonte técnica.
- [x] Espessura do fundo separada da espessura das paredes. Vazia, vale a das paredes.
- [x] Molde de isopor, retirado depois, com as placas na lista de compras.
- [x] Bloco único: tanque com divisórias, em que cada parte é tanque ou faixa para vasos, com litros por parte e a massa da faixa no peso e nas compras.
- [x] Desenho 3D detalhado do bloco: paredes, divisórias, faixa e água de cada parte.
- [x] Teste com dois tanques lado a lado e uma faixa entre eles, no bloco único e em peças separadas.

**Avaliação de hoje:** dois tanques separados, com um vão entre eles e vasos no vão, já podem ser montados, com litros, peso e materiais de cada um. O app **não representa** um bloco único, com a faixa moldada junto: a massa e o peso da faixa ficam fora da conta. Esta fase passa a representar os dois casos.

**Pronto quando:** o traço e o fundo mudam os materiais e o peso, e os gabaritos do protótipo continuam sem divergência.

> **Feita em 26/12/2026.** Front com 527 testes, gabaritos do protótipo sem divergência e cobertura do domínio acima de 90%.
>
> - **Traço padrão das peças novas: 1:2 em volume.** A norma indiana IS 13356:1992, de tanques de ferrocimento, pede de 1:1,5 a 1:2,5 **em massa**. Convertidos, o 1:2 em volume equivale a uns 1:2,3 em massa e fica dentro dela; o 1:3 equivale a uns 1:3,5 e fica fora. Um guia da FAO para barcos de ferrocimento dá a mesma ordem de grandeza (de 1:1,7 a 1:2,5 em peso). Não foi achada norma brasileira específica.
> - **Bloco único:** até quatro tanques iguais ao longo do comprimento, com divisória ou com faixa entre eles. Tanques de tamanhos diferentes no mesmo bloco não são representados: use peças separadas.
> - **Bomba, vazão e filtro** contam o bloco inteiro. A tela explica que a água não passa de um tanque para o outro.
> - **Avisos novos:** cano que cai na parede ou na faixa e vaso que não cabe nela.
> - **Placas do molde de isopor** são estimativa por área, com 10% de perda, em placas de 5 cm.

### Fase 5: lembretes por e-mail

- [x] Tela Configurações > E-mail, no padrão do meu-portfolio, com e-mail de teste.
- [x] Senha cifrada no banco, com as chaves num volume próprio, fora do Git.
- [x] Lembrete ligado ao projeto ou ao próximo passo, com data e hora de Brasília.
- [x] Estados: agendado, enviado, falhou e cancelado, com novas tentativas limitadas.
- [x] Lembrete vencido com o computador desligado sai quando a API voltar, com a data original e sem duplicar.
- [x] Mudar ou concluir o próximo passo cancela o lembrete dele.
- [x] O MCP não cria lembretes nesta fase.

**Pronto quando:** um lembrete chega na caixa de entrada, uma falha aparece na tela com o motivo e reiniciar a API não repete o envio.

> **Feita em 26/12/2026.** Backend com 236 testes e front com 535.
>
> - **MailKit no lugar do `SmtpClient` do .NET**, usado no meu-portfolio: ele atende a porta 465 (TLS direto) e a 587.
> - **Sem envio em dobro:** o lembrete é reservado no banco antes de sair. Se a API cair no meio, ele vira falha com aviso para conferir a caixa de entrada, em vez de sair de novo sozinho.
> - **Tentativas:** cinco, com espera de 5 minutos, 15 minutos, 1 hora e 4 horas. Sem e-mail cadastrado, o lembrete espera na fila sem gastar tentativa.
>
> **Pendência:**
> - [ ] O dono cadastra o e-mail e recebe um lembrete de verdade (exige os containers no ar).

### Fase 6: login com Keycloak

- [x] ADR-009 e container `hortiva-keycloak`, com volume e porta próprios.
- [x] Realm `hortiva` importado no primeiro deploy, com cadastro fechado, client `hortiva-web` e audience `hortiva-api`.
- [x] Usuário criado por script a partir do `.env`, com ID fixo. O realm versionado não leva usuário, e-mail, senha nem segredo.
- [x] Todas as rotas exigem login por padrão. Ficam de fora só a saúde e o MCP, que tem o próprio token.
- [x] Projetos atuais atribuídos ao Felipe e consultas filtradas pelo dono, inclusive no MCP.
- [x] Sem internet, o app abre com a cópia local e só pede login quando a rede volta. A cópia é separada por usuário.
- [x] Testes de ponta a ponta adaptados ao login.
- [x] Agentes `seguranca-owasp-dotnet` e `seguranca-angular`, e `SECURITY.md` atualizado.

**Pronto quando:** sem login nenhum projeto é lido ou gravado, o app abre sem internet e recriar o Keycloak não deixa projeto sem dono.

> **Feita em 26/12/2026.** Backend com 248 testes e front com 548. Dois dos testes do backend sobem o Keycloak de verdade, com o realm do repositório, e entram pela tela dele até a API.
>
> - **Usuário pelo `.env`, sem script:** o próprio Keycloak preenche as variáveis ao importar o realm. O `docker/preparar-env.sh` cria o `.env` com as senhas sorteadas.
> - **Keycloak no PostgreSQL do Hortiva**, num banco separado, e não em H2 como nos irmãos: o backup da Fase 7 copia tudo sem parar o login.
> - **Auditoria:** nenhum achado crítico ou alto. Os três do front foram corrigidos. Os dois do backend só pesam com mais de um usuário e estão no `SECURITY.md` e no `docs/servidor-mcp.md`.
>
> **Pendências:**
> - [ ] O dono cria o `.env`, sobe os containers e entra pela primeira vez.
> - [ ] Rodar a suíte de ponta a ponta com o login, quando o dono pedir.

### Fase 7: backup no Backblaze B2 (feita)

No molde do meus-cursos. A conta, o bucket e as chaves são do Felipe, cadastrados na tela.

- [x] ADR do backup, com o que entra na cópia e como restaurar.
- [x] Cópia do banco, do Keycloak e das chaves de cifra, cifrada antes de sair do computador.
- [x] Bucket e chave próprios do Hortiva, separados dos do meus-cursos e do meu-portfolio.
- [x] Tela Configurações > Backup: conexão, horário, "Fazer backup agora" e histórico.
- [x] Backup atrasado, com o computador desligado na hora marcada, sai quando a API voltar.
- [x] Aviso de falha na tela e por e-mail.
- [x] Guia de restauração, com aviso para guardar a senha do repositório fora do computador.

**Pronto quando:** uma cópia feita pela tela é restaurada num banco vazio, com os mesmos projetos e cadernos.

> **Feita em 26/12/2026.** O critério é cobrado por um teste automatizado: a imagem de verdade da API copia para um S3 local, e o script restaura num PostgreSQL vazio o projeto, o caderno, o login e as chaves. O Backblaze real só entra quando o dono cadastrar a conta.
>
> **Decisões:**
> - **Dentro da API**, com `pg_dump` e restic na imagem dela, em vez de outro container.
> - **Restauração por script**, fora da API. O script recusa banco com dados e tem um modo de ensaio, em bancos separados.
> - **Auditoria:** nenhum achado crítico ou alto. O médio e os baixos foram corrigidos ou estão no `docs/backup.md`.
>
> **Pendências:**
> - [ ] O dono cria o bucket e a chave, cadastra na tela e faz a primeira cópia.
> - [ ] Um ensaio de restauração a partir do Backblaze.

### Fase 8: acesso pelo Wi-Fi de casa (feita)

Pedido do dono em 26/12/2026: usar o Hortiva no tablet e no celular pela rede de casa, sem ngrok e sem expor nada na internet. Começou opcional e desligado; no mesmo dia, o dono decidiu que ele vem ligado.

- [x] ADR do acesso pelo Wi-Fi.
- [x] Porta de entrada com HTTPS só no endereço do computador na rede. Banco, API e Keycloak continuam sem porta na rede.
- [x] Mesmo login no computador e nos aparelhos, ao mesmo tempo.
- [x] Certificado próprio, com a chave da autoridade descartada depois de usada.
- [x] Administração do Keycloak e MCP fechados pelo Wi-Fi.
- [x] Script para ligar e desligar, e guia para instalar o certificado no celular e no tablet.

**Pronto quando:** um navegador entra pelo endereço da rede, com o certificado conferido, e abre os projetos; e o endereço `localhost` continua funcionando.

> **Feita em 26/12/2026.** Um teste automatizado entra pelo endereço da rede com o certificado conferido, usa a API e encontra a administração e o MCP fechados. No navegador, em tamanho de celular, o login, o 3D, as configurações e o modo sem internet funcionaram.
>
> **Auditoria:** nenhum achado crítico. O alto supunha um Keycloak já criado com o endereço antigo, e o do Hortiva ainda não tinha subido. Foram corrigidos a política de conteúdo da página, a conferência do certificado, um contorno da porta de entrada com `..;` e o detalhe de erro da API. O bloqueio proposital do login e a cópia local que fica no aparelho estão no `docs/wifi.md`.
>
> **Pendências:**
> - [ ] O dono reserva o endereço no roteador e instala o certificado no celular e no tablet.

### Fase 9: publicação no servidor (guardada, sem data)

- [ ] ADR nova, revendo a decisão de 18/12/2026 de não publicar.
- [ ] Domínio, HTTPS pelo nginx que já existe e API em modo de produção.
- [ ] Banco e Keycloak sem porta pública, com senhas fortes e segredos fora do Git.
- [ ] Backup da Fase 7 funcionando no servidor, com uma restauração testada.
- [ ] Migração dos projetos do computador para o servidor.
- [ ] Conector do Hortiva no chat do Claude, com um token separado do usado no Claude Code.
- [ ] Nova rodada dos agentes de segurança antes de abrir o acesso.

**Pronto quando:** uma anotação feita no Claude pelo celular aparece no caderno e o backup foi restaurado com sucesso.

### Fase 10: paletas de cores e telas mais simples (feita)

Pedido do dono em 26/12/2026: um visual mais suave, com paletas para escolher, salvas nas preferências do usuário como no Planuz.

- [x] Paletas Sálvia (padrão) e Brisa, com claro e escuro conforme o aparelho e contraste conferido.
- [x] Escolha em Configurações > Aparência, guardada no servidor por usuário, com uma cópia no navegador para abrir sem piscar e sem internet.
- [x] Lista de projetos com as ações menos usadas no menu "⋯".
- [x] Grupos de peças que abrem e fecham, com busca.
- [x] No celular, o 3D ocupa a tela e o painel vira uma gaveta embaixo dele.
- [x] Wi-Fi ligado por padrão.

**Pronto quando:** a paleta escolhida num aparelho aparece no outro, e as telas funcionam no computador e no celular.

> **Diferença do protótipo:** o visual deixa de seguir as cores e o painel do `simulador.html`. As regras e os cálculos continuam iguais.

## Regras que valem em todas as fases

- **Credenciais separadas** das dos outros projetos: login, MCP, e-mail e backup.
- **`SECURITY.md`** atualizado na mesma fase que muda uma promessa dele. As fases 3, 5, 6, 7, 8 e 9 mudam alguma.
- **O que o Claude lê no caderno é dado**, não instrução. As descrições das ferramentas dizem isso.
- **Exportar o JSON** continua levando só a montagem, no contrato do protótipo.

## Fora deste plano

- Excluir ou editar registros pelo MCP.
- Mais de um usuário e cadastro aberto.
- Anexos e fotos no caderno.
- Lembretes por WhatsApp ou outra rede.
