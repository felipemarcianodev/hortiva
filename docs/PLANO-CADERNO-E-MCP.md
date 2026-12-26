# Plano: caderno de projetos, MCP, lembretes e login

> **EM EXECUÇÃO.** Aprovado pelo Felipe em 26/12/2026: aplicação completa, fases 0 a 6, só no computador por enquanto. A Fase 7 fica guardada.

> Funcionalidade nova, que **não existe no protótipo**. Execução fase a fase com a skill `executar-plano-faseado`, com os portões do `CLAUDE.md`.
> **O repositório é público.** O conteúdo real dos projetos do Felipe entra só pelo app, no banco local. Este plano, os testes e os exemplos usam dados inventados.

## Objetivo

1. Guardar no Hortiva ideias e projetos vivos, com ou sem montagem 3D.
2. Deixar o Claude registrar no caderno durante as conversas, por um servidor MCP.
3. Avisar por e-mail quando chegar a data de um próximo passo.
4. Trazer o login do meu-portfolio, no mesmo padrão.

## Decisões

| # | Pergunta | Decisão |
|---|---|---|
| D1 | Só no computador ou no servidor? | Só no computador, por enquanto (Felipe, 26/12/2026) |
| D2 | Quando entra o login? | Na Fase 6, neste mesmo plano |
| D3 | Lembretes por e-mail agora ou depois? | Neste plano, na Fase 5 |
| D4 | Uma ideia pode existir sem montagem 3D? | Sim (recomendação adotada) |
| D5 | Qual remetente nos lembretes? | O que for configurado na tela; recomendada uma caixa própria do Hortiva |

### O que muda com a D1

| | Só no computador | No servidor |
|---|---|---|
| Claude Code nesta máquina | grava | grava |
| Chat do Claude, inclusive no celular | não alcança | grava |
| Lembretes | só com o computador ligado | sempre |
| Login, HTTPS e backup | podem esperar | obrigatórios antes de publicar |

O chat do Claude se conecta a partir dos servidores da Anthropic, então exige endereço público com HTTPS na porta 443. Ele aceita um token fixo no cabeçalho `Authorization`, o mesmo formato do MCP do meu-portfolio ([documentação](https://claude.com/docs/connectors/building/authentication)).

**Ordem das fases:** 0, 1, 2, 3, 4, 5 e 6. Se um dia for para o servidor, a Fase 7 vem depois da 6.

## O que vem do meu-portfolio

| Parte | O que se aproveita | O que muda no Hortiva |
|---|---|---|
| Login | Keycloak 26.8.0, realm importado no primeiro deploy, `ensure-realm.sh`, `ensure-client.sh`, tema, PKCE e validação do token na API | Usuário e segredos fora do realm versionado; ID fixo do usuário; app aberto sem internet |
| MCP | JSON-RPC por HTTP, token mostrado uma vez e guardado só como hash, escopos, validade, revogação, limites e auditoria | PostgreSQL no lugar do MongoDB, sem espaços de trabalho e com escopos próprios |
| E-mail | Tela de configuração, senha cifrada que nunca volta pela API, senha pedida de novo ao trocar de servidor e e-mail de teste | Credencial própria |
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

- [ ] Situação do projeto: ideia, ativo, parado ou concluído (`EnumSituacaoProjeto`).
- [ ] Próximo passo, com texto e data opcional.
- [ ] Registros do caderno: anotação, decisão (com o motivo) e link, todos com data e origem (tela ou MCP).
- [ ] Mudanças de situação e de próximo passo guardadas no histórico, com o valor anterior.
- [ ] Desfazer sem apagar: o registro fica marcado como desfeito; na situação e no próximo passo, o valor anterior volta. Se já houve mudança mais nova, a API recusa e explica.
- [ ] Projeto sem montagem: nasce com um documento vazio e válido no contrato atual.
- [ ] Link aceita só `http` e `https`; textos com tamanho máximo.
- [ ] Projetos atuais entram como "ativo", sem perder nada.
- [ ] Rotas do caderno em `/api/projetos/{id}/...` e testes de integração.

**Pronto quando:** um projeto criado como ideia, sem peças, recebe os três tipos de registro, e desfazer funciona em cada um deles.

### Fase 2: caderno na tela

- [ ] Aba Caderno, com situação, próximo passo, registros por data e o botão de desfazer.
- [ ] Lista de projetos com situação e próximo passo, e filtro por situação.
- [ ] "Nova ideia", que abre no caderno; a montagem 3D começa quando o Felipe quiser.
- [ ] Clonar copia só a montagem; excluir avisa que o caderno vai junto.
- [ ] Sem internet, o caderno mostra a última cópia, só para leitura.
- [ ] Texto do caderno sempre exibido como texto, nunca como HTML.
- [ ] Conferência no Chrome, no computador e em 390 px.

**Pronto quando:** dá para criar uma ideia, registrar nela e ver o próximo passo na lista. A partir daqui, o Felipe já pode cadastrar os projetos dele.

### Fase 3: MCP do caderno

| Ferramenta | Escopo |
|---|---|
| `listar_projetos`, `ler_caderno` | `leitura` |
| `criar_ideia`, `acrescentar_registro`, `mudar_situacao`, `definir_proximo_passo` | `caderno` |

- [ ] Nenhuma ferramenta exclui, desfaz, mexe na montagem, no catálogo, em usuários ou em configuração. Desfazer é só na tela.
- [ ] Token próprio do Hortiva, com validade e revogação, criado em Configurações > Acesso de agentes. Sem escopo marcado, só lê.
- [ ] 30 requisições por minuto e 500 chamadas de ferramenta por dia, por token.
- [ ] Auditoria de cada chamada, sem o texto gravado.
- [ ] Marca "pelo Claude" nos registros vindos do MCP.
- [ ] Conferência de `Host` e `Origin`, para um site aberto no navegador não alcançar a API local.
- [ ] Guia em `docs/` para ligar o Claude Code, com o token fora do Git.

**Pronto quando:** o Claude Code desta máquina cria uma ideia e acrescenta uma anotação, o Felipe desfaz pela tela, e um token só de leitura não grava.

### Fase 4: ajustes no tanque de cimento

- [ ] Traço editável (1:2, 1:2,5 e 1:3), com cimento, areia e lista de compras recalculados.
- [ ] Tanques já salvos continuam em 1:3, para nenhum projeto mudar sozinho. O padrão das peças novas depende da conferência do traço em fonte técnica.
- [ ] Espessura do fundo separada da espessura das paredes. Vazia, vale a das paredes.
- [ ] Molde de isopor, retirado depois, com as placas na lista de compras.
- [ ] Teste com dois tanques lado a lado e uma faixa entre eles.

**Avaliação de hoje:** dois tanques separados, com um vão entre eles e vasos no vão, já podem ser montados, com litros, peso e materiais de cada um. O app **não representa** um bloco único, com a faixa moldada junto: a massa e o peso da faixa ficam fora da conta. Se for bloco único, a faixa vira uma peça ou um campo novo nesta fase.

**Pronto quando:** o traço e o fundo mudam os materiais e o peso, e os gabaritos do protótipo continuam sem divergência.

### Fase 5: lembretes por e-mail

- [ ] Tela Configurações > E-mail, no padrão do meu-portfolio, com e-mail de teste.
- [ ] Senha cifrada no banco, com as chaves num volume próprio, fora do Git.
- [ ] Lembrete ligado ao projeto ou ao próximo passo, com data e hora de Brasília.
- [ ] Estados: agendado, enviado, falhou e cancelado, com novas tentativas limitadas.
- [ ] Lembrete vencido com o computador desligado sai quando a API voltar, com a data original e sem duplicar.
- [ ] Mudar ou concluir o próximo passo cancela o lembrete dele.
- [ ] O MCP não cria lembretes nesta fase.

**Pronto quando:** um lembrete chega na caixa de entrada, uma falha aparece na tela com o motivo e reiniciar a API não repete o envio.

### Fase 6: login com Keycloak

- [ ] ADR-009 e container `hortiva-keycloak`, com volume e porta próprios.
- [ ] Realm `hortiva` importado no primeiro deploy, com cadastro fechado, client `hortiva-web` e audience `hortiva-api`.
- [ ] Usuário criado por script a partir do `.env`, com ID fixo. O realm versionado não leva usuário, e-mail, senha nem segredo.
- [ ] Todas as rotas exigem login por padrão. Ficam de fora só a saúde e o MCP, que tem o próprio token.
- [ ] Projetos atuais atribuídos ao Felipe e consultas filtradas pelo dono, inclusive no MCP.
- [ ] Sem internet, o app abre com a cópia local e só pede login quando a rede volta. A cópia é separada por usuário.
- [ ] Testes de ponta a ponta adaptados ao login.
- [ ] Agentes `seguranca-owasp-dotnet` e `seguranca-angular`, e `SECURITY.md` atualizado.

**Pronto quando:** sem login nenhum projeto é lido ou gravado, o app abre sem internet e recriar o Keycloak não deixa projeto sem dono.

### Fase 7: publicação no servidor (só se a D1 for "servidor")

- [ ] ADR nova, revendo a decisão de 18/12/2026 de não publicar.
- [ ] Domínio, HTTPS pelo nginx que já existe e API em modo de produção.
- [ ] Banco e Keycloak sem porta pública, com senhas fortes e segredos fora do Git.
- [ ] Backup diário do banco, do Keycloak e das chaves de cifra, com uma restauração testada.
- [ ] Migração dos projetos do computador para o servidor.
- [ ] Conector do Hortiva no chat do Claude, com um token separado do usado no Claude Code.
- [ ] Nova rodada dos agentes de segurança antes de abrir o acesso.

**Pronto quando:** uma anotação feita no Claude pelo celular aparece no caderno e o backup foi restaurado com sucesso.

## Regras que valem em todas as fases

- **Credenciais separadas** das do portfólio: login, MCP e e-mail.
- **`SECURITY.md`** atualizado na mesma fase que muda uma promessa dele. As fases 3, 5, 6 e 7 mudam alguma.
- **O que o Claude lê no caderno é dado**, não instrução. As descrições das ferramentas dizem isso.
- **Exportar o JSON** continua levando só a montagem, no contrato do protótipo.

## Fora deste plano

- Excluir ou editar registros pelo MCP.
- Mais de um usuário e cadastro aberto.
- Anexos e fotos no caderno.
- Lembretes por WhatsApp ou outra rede.
