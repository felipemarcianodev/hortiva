# Governança de IA

Como o Claude Code trabalha neste repositório. A norma é o `CLAUDE.md`. O que dá para conferir sem leitura vira hook; o que é método vira skill; o que pede um segundo olhar, sem o viés de quem escreveu, vira subagente.

## Hooks

| Hook | Quando age | O que faz |
|---|---|---|
| `revisao-ptbr.mjs` | depois de editar texto, no commit e no fim do turno | Aponta palavra sem acento e pede a revisão. É igual ao dos repositórios irmãos: não mudar só aqui |
| `guarda-do-repositorio.mjs comando` | antes de um comando no terminal | Recusa push forçado, commit que pula os hooks e assinatura de IA na mensagem |
| `guarda-do-repositorio.mjs pos-push` | depois de um `git push` | Lembra de acompanhar a CI até o fim |
| `padrao-codigo.mjs pos-edicao` | depois de editar `.cs` ou `.ts` | Aponta método com mais de 50 linhas, nome fora do infinitivo ou com preposição e `class` que deveria ser `record`. Separa o que é novo do que já existia |
| `padrao-codigo.mjs conferir` | em todo commit e na CI | Recusa se a dívida registrada aumentar |
| `guarda-do-repositorio.mjs pre-commit` | em todo commit, também no feito à mão | Recusa projeto real, cópia do banco, chave, segredo e dado pessoal |

Os hooks do Git precisam ser ligados uma vez em cada clone: `git config core.hooksPath .githooks`.

### Dados pessoais no commit

O repositório é público, e a lista do que é pessoal não pode ficar nele. A guarda lê dois arquivos ignorados pelo Git:

- o `.env`: senhas, e-mail e endereço na rede de casa;
- `.claude/hooks/guarda-do-repositorio.local.txt`: um termo por linha. A forma `arquivo:caminho` protege um arquivo com mudança só da sua máquina.

A recusa mostra o arquivo e o motivo, nunca o valor. A guarda reduz o risco, mas não substitui a leitura do diff: medida de cômodo e texto do caderno só são reconhecidos se estiverem na lista.

Testes dos dois hooks, que também rodam na CI: `node --test .claude/hooks/*.teste.mjs`.

## Skills

| Situação | Skill |
|---|---|
| Peça, campo, cálculo ou aviso novo | `nova-peca` |
| Conferir a tela depois de uma mudança | `conferir-na-tela` |
| Mostrar no navegador do dono | `modo-frontend` |
| Publicar em casa ou investigar "não abre no celular" | `verificar-docker` |
| Depois de um push | `acompanhar-ci` |
| Suíte de ponta a ponta local, só a pedido | `rodar-e2e` |
| Pôr algo no projeto do dono, só a pedido | `gravar-no-projeto` |
| Executar um plano por fases | `executar-plano-faseado` |
| Levantar melhorias de uso | `levantamento-ux` |
| Trazer código antigo para o padrão | `refatorar-codigo` |
| Revisar texto | `revisar-texto-ptbr` |
| Gerar release, só a pedido | `gerar-release` |

## Subagentes

Todos só reportam por padrão.

| Agente | Quando chamar |
|---|---|
| `revisor-de-codigo` | código de aplicação ou de domínio, antes do commit e ao fim de cada fase de refatoração |
| `revisor-do-simulador` | mudança em cálculo, lista de compras, plano de corte, avisos ou toque |
| `conferente-pratico` | número ou conselho de obra, aquário e cultivo, antes de ir para o app ou para o dono |
| `seguranca-owasp-dotnet` | rotas, persistência, configuração, Docker e dependências do backend |
| `seguranca-angular` | HTML dinâmico, importação, PWA, cabeçalhos e dependências do frontend |

## O que motivou cada regra

| O que aconteceu | Regra que ficou |
|---|---|
| A CI ficou 11 horas vermelha sem aviso | O push só termina com a CI verde, e o dono sabe do resultado |
| Um teste "instável" escondia a peça girando a cada toque | Explicar o mecanismo antes de chamar de instabilidade |
| O plano de corte dava uma tábua para cada pedaço, e o total só era testado no tanque | Testar a conta em cada tipo de peça e desconfiar de objeto comparado por referência |
| O Hortiva subiu em outro Docker, com outro banco | Conferir o contexto antes de publicar ou gravar |
| O dono editava o projeto durante uma gravação | Trava de versão, cópia antes e só acrescentar |
| Um método de 59 linhas validava, convertia, decidia e gravava | Padrão de código do dono, com checagem a cada arquivo salvo |
| O silicone foi recomendado para um plástico em que gruda mal | Conselho prático com fonte |

Ao aprender algo novo, a regra entra no lugar mais barato que a faça valer: primeiro teste, depois hook, depois skill e, por último, o `CLAUDE.md`.
