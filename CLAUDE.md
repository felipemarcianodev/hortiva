# Hortiva — CLAUDE.md

> Contexto principal do projeto para o Claude Code. Governança herdada do Planuz e do meu-portfolio, adaptada ao Hortiva.

Responda em português brasileiro, salvo em situações em que seja solicitado responder ou escrever em outro idioma; obedeça aos padrões gramaticais e de acentuação de cada língua.

> **REGRA BLOQUEANTE — português do Brasil com acentuação correta.** Toda documentação (`docs/`, README, ADR, plano), texto de tela e mensagem de commit segue a gramática, a ortografia e a acentuação do português do Brasil. É proibido escrever documentação em ASCII sem acentos.

## Estilo de resposta a perguntas

Ao responder **perguntas** (dúvidas conceituais, de viabilidade, "é possível", "o que é", "vale a pena", "faz sentido"), responda de forma **curta e direta**:

- Comece pela resposta objetiva (**sim/não + 1 linha**).
- Depois, bullets curtos só com o essencial: impacto, trade-off relevante e, se couber, o próximo passo.
- **Não detalhe além disso**, a menos que o usuário peça ("detalhe", "explique melhor", "aprofunde", "passo a passo").

Vale para **perguntas**, não para a execução de tarefas de código, em que o rigor e a verificação normais continuam.

---

## O que é o Hortiva

Simulador 3D de espaço de cultivo: monta um cômodo e coloca nele canteiros, bancadas, estantes, aquaponia com tambores, bombas e canos, luzes e outras peças. Calcula o plano de corte da madeira, os canos e conexões, o peso, a carga nos rodízios, a bomba necessária e a lista de compras. Valida o projeto com avisos ligados a cada peça e tem uma aba de cotações com três lojas e o status de compra e montagem de cada peça.

- **Plano de construção (fases):** `docs/PLANO-HORTIVA.md`.
- **Especificação viva:** `docs/referencia/simulador.html`, o protótipo em HTML com three.js r128. Quando houver dúvida sobre um comportamento, abra o arquivo, ache a função e reproduza a regra sem inventar outra. **Quando o protótipo e o plano discordarem, o protótipo vale** e a diferença vira nota no plano.
- **Contrato do projeto:** o JSON do protótipo (`cfg`, `seq`, `objs`, `quotes`). Todo JSON exportado pelo protótipo precisa abrir no Hortiva sem perder nada.
- **Além do protótipo:** peça e campo novos entram no mesmo JSON, e campo ausente vale o comportamento antigo (ADR-012). Roteiro na skill `nova-peca`.
- **Repositório público:** `github.com/felipemarcianodev/hortiva`.

## Stack

- **Backend:** ASP.NET Core 10 com controllers, C#, PostgreSQL 16 via EF Core e Npgsql (projeto guardado como JSONB).
- **Frontend:** Angular 21 (standalone e signals), three.js na camada de cena, Vitest no domínio TypeScript e Playwright nos testes de ponta a ponta.
- **Infra:** Docker Compose local (Postgres, Keycloak, API e front). Login em `docs/login.md` e backup em `docs/backup.md`. Acesso pelo Wi-Fi, ligado por padrão, em `docs/wifi.md` (ADR-011): só o container `hortiva-wifi` atende na rede, e rota nova que não deva sair do computador é fechada no `docker/wifi/Caddyfile`.

## Estrutura de pastas

```
hortiva/
├── backend/
│   ├── hortiva.slnx
│   ├── Directory.Build.props          # net10.0, Nullable, ImplicitUsings, versão lida de VERSION
│   ├── src/
│   │   ├── Hortiva.API/               # apresentação: controllers, Program.cs, middleware
│   │   ├── Hortiva.Application/       # orquestra: AppServices, DTOs, validadores
│   │   ├── Hortiva.Domain/            # entidades, enums, serviços de domínio, interfaces de repositório
│   │   ├── Hortiva.Infra.Data/        # EF Core, DbContext, configurações, migrations, repositórios
│   │   └── Hortiva.Infra.Ioc/         # registro de injeção de dependência
│   └── tests/
│       └── Hortiva.Tests/             # xUnit + Testcontainers
├── frontend/
│   └── src/
│       ├── dominio/                   # TypeScript puro: tipos, regras e cálculos do simulador
│       ├── styles.scss                # só os @use dos parciais de app/tema/
│       └── app/                       # molde de pastas do Planuz, com nomes em português
│           ├── nucleo/
│           │   ├── servicos/          # serviços HTTP da API e stores com signals (projeto, catálogo)
│           │   └── modelos/           # tipos da API e ErroDaApi
│           ├── layout/                # moldura da tela (cabeçalho com as abas)
│           ├── paginas/               # uma pasta por tela, com os subcomponentes em subpastas
│           │   ├── projetos/          # tela principal: lista de projetos com pesquisa
│           │   ├── caderno/           # situação, próximo passo e registros do projeto aberto
│           │   ├── simulador/         # cena/ (three.js) e painel/, na rota /montagem
│           │   ├── configuracoes/     # conta, aparência (paleta), e-mail dos lembretes, backup e acesso de agentes (tokens do MCP)
│           │   ├── cotacoes/
│           │   └── saude/
│           ├── compartilhado/
│           │   └── componentes/       # componentes usados por mais de uma tela
│           └── tema/                  # parciais SCSS globais
├── docker/
├── docs/
│   ├── README.md                      # índice da documentação
│   ├── governanca-ia.md               # hooks, skills e subagentes, e o que motivou cada um
│   ├── PLANO-*.md
│   ├── adr/
│   └── referencia/simulador.html
├── docker-compose.yml
├── VERSION
└── CLAUDE.md
```

## Pastas do frontend — BLOQUEANTE

O `frontend/src/app` segue o molde do Planuz e do gestao-comercio-exterior (`core`, `layout`, `pages`, `shared`, `theme`), com os nomes em português: `nucleo/servicos`, `nucleo/modelos`, `layout`, `paginas/<tela>`, `compartilhado/componentes` e `tema`. Tela nova ganha a própria pasta em `paginas/`; subcomponente de uma tela só fica numa subpasta dela; componente usado por mais de uma tela vai para `compartilhado/componentes/<nome>/`. Nenhuma pasta nova na raiz de `app` sem decisão do dono. O `src/dominio` fica fora de `app` de propósito (ADR-003).

**Estilos (molde do Planuz em três camadas):**
1. `app/tema/`: parciais SCSS sem camada (`@layer`), reunidos pelo `src/styles.scss`. As cores saem das variáveis de `_variaveis.scss`, com duas paletas (Sálvia, a padrão, e Brisa), cada uma com claro e escuro. Tela nova usa essas variáveis, nunca cor fixa. A escolha fica nas preferências do usuário (`/api/preferencias`, `AparenciaService`).
2. Tailwind v4 nos templates (`src/tailwind.css`), **sem o preflight**, para não mudar a base do protótipo. Os utilitários ficam em `@layer utilities` e por isso nunca sobrescrevem o `tema/`; use-os para layout, espaçamento e ajustes pontuais em telas novas.
3. Estilo do componente só para `:host`, pseudo-elementos e `@keyframes`.

## Arquitetura do backend — BLOQUEANTE

Camadas simples, **sem Clean Architecture, sem CQRS, sem BuildingBlocks e sem bounded contexts**: um contexto só.

| Camada | Papel | Pode referenciar |
|---|---|---|
| `Hortiva.API` | Apresentação: recebe a requisição, chama a Application e devolve a resposta | `Application`, `Infra.Ioc` |
| `Hortiva.Application` | Orquestra o caso de uso: valida a entrada (`Validators`), chama o serviço de domínio, grava e converte (`Adapters`) | `Domain` |
| `Hortiva.Domain` | Entidades, enums, serviços de domínio e interfaces de repositório | nada |
| `Hortiva.Infra.Data` | EF Core, `DbContext`, mapeamentos e repositórios | `Domain` |
| `Hortiva.Infra.Ioc` | Registra a Application e a Infra.Data no contêiner de DI | `Application`, `Infra.Data` |

- A `API` **nunca** referencia a `Infra.Data` direto, e o controller não usa `DbContext`.
- **Registro de DI:** cada camada registra os próprios tipos (`AddApplication` na Application, `AddInfraData` na Infra.Data); o `Infra.Ioc` só compõe os dois no `AddHortiva`, sem usar tipos do Domain. A API chama apenas o `AddHortiva`.
- **Login e dono (ADR-009):** rota nova já nasce fechada (só saúde e MCP dispensam login); entidade nova ligada a projeto ganha filtro por dono no `HortivaDbContext`; o que vale para todos exige a política `LoginDoKeycloak.Administrador`. Rotina interna usa `UsuarioAtual.AgirComoSistema()`, nunca numa requisição.
- **Backup (ADR-010):** o `pg_dump` e o restic rodam só pela `FerramentasDeBackup`, com o ambiente limpo e sem a saída deles no log. Tabela nova já entra na cópia; arquivo novo fora do banco precisa ser incluído nela. Mudou o que é copiado: `BackupRestauradoTests` e `backend/restaurar.sh` mudam juntos.
- **Erros da API:** corpo `{ codigo, mensagem, versaoAtual? }`, com os códigos `validacao` (400), `nao-autenticado` (401), `sem-permissao` (403), `nao-encontrado` (404), `conflito-de-versao` (409), `operacao-recusada` (409), `corpo-muito-grande` (413), `contrato-invalido` (422) e `erro-do-servidor` (500, sem detalhe). A Application devolve `Resultado<T>` e não conhece HTTP; o controller converte.
- O teste de arquitetura em `Hortiva.Tests` cobra essas dependências: dependência nova que quebre a tabela não passa.
- Regra de negócio fica no `Domain` (entidade ou serviço de domínio), não no controller nem no repositório.
- **Migrations** ficam na `Hortiva.Infra.Data` (não na API, como no Planuz: lá a API dependeria do `DbContext`). Para gerar: `dotnet ef migrations add <Nome> --project backend/src/Hortiva.Infra.Data --startup-project backend/src/Hortiva.API -o Migrations`. O `dotnet-ef` é ferramenta local (`dotnet-tools.json`): `dotnet tool restore` uma vez por clone.
- **Pacotes NuGet na linha 10** (EF Core, Npgsql, Mvc.Testing): a versão mais nova de vários já é do .NET 11 e não instala em `net10.0`. Fixar a versão no `dotnet add package -v`.

## Domínio do simulador em TypeScript — BLOQUEANTE

- Os cálculos do simulador (plano de corte, canos, joelhos e luvas, peso, rodízios, bombas, isopor, lista de compras) e as regras de aviso ficam em `frontend/src/dominio`, em **TypeScript puro**.
- `frontend/src/dominio` **não importa** Angular, three.js nem nada do navegador. Cada cálculo e cada regra de aviso tem teste no Vitest.
- O 3D é uma projeção do estado, nunca a fonte dele: o componente Angular entrega o estado à camada `cena/` e recebe eventos (peça clicada, arrastada, solta).
- O backend não recalcula as regras do simulador: valida o contrato do JSON, guarda, versiona e cuida de catálogo, lojas e preços.
- **Projetos reais do Felipe** (os JSON que ele passa para desenvolver) **nunca vão para o repositório**, que é público: ficam em `frontend/src/dominio/testes/local/` e `docs/referencia/projeto-*.json`, ambos no `.gitignore`. Antes de publicar qualquer arquivo que veio dele, perguntar.
- **Gabarito:** `frontend/ferramentas/gabarito/` roda o próprio protótipo no jsdom e grava as saídas esperadas em `frontend/src/dominio/testes/gabaritos/`, comparadas pelo `gabarito.spec.ts`. Mudou regra do domínio: o gabarito diz se ainda bate com o protótipo. **Nunca editar um gabarito à mão**; regerar com `node ferramentas/gabarito/gerar.mjs` (as fixtures com `criar-fixtures.mjs`). Divergência intencional do protótipo exige decisão do dono e nota no plano.
- **Conta que vale para várias peças é testada em cada uma.** Não agrupe nem compare por referência objeto que uma função recria a cada chamada.
- **Número de obra, aquário ou cultivo** (peso, carga, traço, vazão, produto seguro) passa pelo agente `conferente-pratico`; sem ensaio, a tela diz que é estimativa.
- Cobertura: `npm run test:cobertura` mede só `src/dominio`, com piso de 90% nas quatro métricas (`angular.json`).

## Padrão de código (bloqueante)

Vale para todo código C# e TypeScript, novo ou refatorado. Norma, exemplos e exceções em `docs/padrao-de-codigo.md`.

- **Nome de método é ação:** verbo no infinitivo e sem preposição (`ObterItem`, não `ItemPorId`). Teste segue `Metodo_Cenario_ResultadoEsperado`.
- **Método com até 50 linhas.**
- **`record` no lugar de `class`** para o que é só leitura: DTO, requisição, comando e objeto de valor. Entidade continua `class`.
- **DDD:** a camada de aplicação só orquestra e chama o serviço de domínio, que tem uma ação bem definida. O domínio é rico: a entidade protege as próprias regras.
- **Serviço de domínio com programação defensiva:** confere argumentos e estado na entrada.
- **FluentValidation antes de persistir**, em toda entrada que grava.
- **Design pattern quando facilita a leitura:** Strategy no lugar de `switch` com vários comportamentos; adapter ou factory para converter entidade em DTO e o contrário.
- **SOLID, DRY, KISS e YAGNI**, com rigor. Pattern sem necessidade também fere a regra.

**Como é cobrado:** `.claude/hooks/padrao-codigo.mjs` confere nome, tamanho e `record` a cada edição; o agente `revisor-de-codigo` lê o resto antes do commit. **Código que já existia** é refatorado sem mudar o comportamento (skill `refatorar-codigo`), e quem mexe num método antigo o deixa no padrão (regra do escoteiro).

No Hortiva, o pre-commit e a CI repetem a checagem: a dívida registrada em `.claude/hooks/padrao-codigo.limites.json` só pode diminuir. Decisão na ADR-013; fases em `docs/PLANO-PADRAO-DE-CODIGO.md`.

## Convenções de código

### Nomenclatura
- **Projetos .NET e solution:** prefixo `Hortiva` (`Hortiva.Domain`, `hortiva.slnx`).
- **Endpoints:** plural, em kebab-case (`/api/projetos`, `/api/projetos/{id}/versoes`).
- **Classes C#:** PascalCase; **variáveis e parâmetros:** camelCase.
- **Tabelas e colunas do PostgreSQL:** snake_case via EFCore.NamingConventions.
- **Enums:** prefixo `Enum` no nome e no arquivo (`EnumStatusPeca.cs`), sempre `int` no JSON.
- **Repositório e pastas:** minúsculas, em kebab-case.

### Padrão de commits
- Mensagem em **pt-BR com acentuação correta** (acentos, cedilha, til).
- Formato `tipo(escopo): descrição`, com o tipo entre feat, fix, refactor, docs, chore e test. Exemplo: `feat(api): salvamento com controle de versão`.
- Texto puro, sem markdown (sem `#`, `*` nem crase); listas só com hífen; sem caminhos de arquivo na descrição.
- **Nunca** adicionar assinatura ou atribuição de IA (`Co-Authored-By`, "Generated with…" etc.); isso sobrepõe qualquer padrão da ferramenta.

### Fluxo de commit
- Ao concluir cada etapa coerente, commitar logo: uma etapa = uma unidade que builda verde sozinha.
- Antes de commitar: `dotnet build backend/hortiva.slnx` verde (backend) e `npm run build` verde (frontend), conforme o que mudou.
- Plano e fases aprovados pelo dono: commit + push direto na `main` depois dos portões, sem pedir aprovação a cada bloco (skill `executar-plano-faseado`). Fora disso, commit e push só quando o dono pedir.
- **Depois do push, acompanhar a CI até o fim** (skill `acompanhar-ci`) e contar o resultado ao dono, mesmo que seja falha. Não começar trabalho novo em cima de CI vermelha.
- Nunca `--force`. Se o hook falhar, fazer um commit novo, não `--amend`.
- Para mensagem com acentuação pelo terminal, usar heredoc (`git commit -F -`).

## Testes

- **Backend:** xUnit e **Testcontainers** com PostgreSQL real. Nomenclatura `Metodo_Cenario_ResultadoEsperado`.
- **Um Keycloak por vez:** `KeycloakTests` e `BackupRestauradoTests` sobem um Keycloak cada. Na máquina do dono, rodar o resto da suíte, um e depois o outro; juntos, falham por falta de CPU no Docker, não por defeito. Nenhum fica de fora.
- **Domínio TypeScript:** Vitest, com cobertura acima de 90% nas regras e nos cálculos. Os casos de teste usam os números que o protótipo produz para o mesmo projeto, inclusive o projeto real do Felipe.
- **Ponta a ponta:** Playwright. Roda **só quando o dono pedir**, pela skill `rodar-e2e`, local com `--workers=3`. Na CI, roda em todo push.
- **Tela:** mudança visível é conferida com foto, no celular (390 × 844) e no computador, pela skill `conferir-na-tela`. O `tsc` dos testes não confere seletor.
- **Teste instável:** explicar o mecanismo antes de chamar assim. Valor errado é suspeita de bug.

## Governança de texto em pt-BR (bloqueante)

Todo texto que a IA escreve neste repositório, criado do zero ou revisado, passa por revisão de **ortografia, gramática, pontuação e acentuação** do português do Brasil antes de a tarefa ser dada por concluída.

- **Método:** skill `revisar-texto-ptbr` (`.claude/skills/revisar-texto-ptbr/SKILL.md`).
- **Automático:** `.claude/hooks/revisao-ptbr.mjs`, ligado em `.claude/settings.json`.
  - Depois de cada edição em `.md`, `.mdx`, `.txt`, `.adoc` e `.rst`, aponta palavra sem acento.
  - Antes de `git commit`, recusa mensagem com palavra sem acento.
  - No fim do turno, pede a revisão completa do texto tocado.
- **Commit feito fora do Claude:** `.githooks/commit-msg` roda a mesma checagem. Cada clone liga uma vez com `git config core.hooksPath .githooks`.
- **Falso positivo:** acrescentar a palavra em `.claude/hooks/revisao-ptbr.permitidas.txt` (uma por linha, em minúsculas).
- **Fonte:** a governança nasceu no `meu-portfolio` e é replicada sem alteração nos repositórios irmãos. Se o hook ou a skill mudarem lá, replicar aqui no mesmo dia.

## Segurança

- **Dados do dono nunca vão para o repositório:** nem em doc, exemplo, teste, seed, mensagem de commit ou nome de arquivo. O hook `guarda-do-repositorio.mjs` recusa o que reconhece no commit; o resto depende de ler o diff. Termo pessoal novo entra em `.claude/hooks/guarda-do-repositorio.local.txt`, fora do Git.
- **Gravar no projeto do dono** só a pedido e pela skill `gravar-no-projeto`: cópia antes, trava de versão, só acrescentar e registro no caderno.
- Antes de release, a skill `gerar-release` roda os agentes `seguranca-owasp-dotnet` e `seguranca-angular` (`.claude/agents/`). Achado Crítico ou Alto bloqueia a release até o dono decidir.
- Fora da release, chamar os agentes ao mexer em importação de JSON, persistência, configuração, Docker, PWA ou dependências.
- Os agentes só auditam; corrigir é um pedido à parte.

## Skills disponíveis

| Skill | Uso |
|---|---|
| `nova-peca` | Roteiro para peça, campo, cálculo ou aviso novo no simulador |
| `conferir-na-tela` | Fotos e estado da cena num navegador sem janela, sem Docker |
| `modo-frontend` | Valida a interface real no Chrome do dono |
| `verificar-docker` | Publica no Docker e no Wi-Fi e faz o smoke test |
| `acompanhar-ci` | CI até o fim depois do push, com diagnóstico da falha |
| `rodar-e2e` | Suíte Playwright local, só quando o dono pede |
| `gravar-no-projeto` | Acrescenta peças no projeto do dono, só quando ele pede |
| `executar-plano-faseado` | Executa `docs/PLANO-HORTIVA.md` (ou outro plano) fase a fase, com os portões |
| `levantamento-ux` | Levantamento de UX e plano faseado em `docs/ux/` |
| `refatorar-codigo` | Traz código antigo para o padrão sem mudar o comportamento |
| `revisar-texto-ptbr` | Revisão de pt-BR de todo texto escrito |
| `gerar-release` | Release semver, só quando o dono pede |

Subagentes em `.claude/agents/`, que por padrão só reportam: `revisor-de-codigo` (padrão de código, antes do commit), `revisor-do-simulador` (cálculo e toque, antes do commit), `conferente-pratico` (número e conselho com fonte), `seguranca-owasp-dotnet` e `seguranca-angular`. O mapa completo está em `docs/governanca-ia.md`.

## Ambiente de desenvolvimento

- **Processos da máquina:** o dono roda vários projetos e sessões do Claude ao mesmo tempo (Planuz, Rastro, MovePlus). Nunca encerrar processo por nome: só pelo PID que comprovadamente é desta sessão.
- Rodar `dotnet build-server shutdown` depois de build e testes do backend, e derrubar o `ng serve` e outros servidores de teste no fim do trabalho.
- **Docker:** perguntar antes de subir containers se o dono não pediu. Containers de teste (Testcontainers) só são limpos pelo label `org.testcontainers=true`.
- Nunca mexer em containers de outros projetos: só `hortiva-*`.
- **Docker Desktop é o que vale** (contexto `desktop-linux`), desde 27/12/2026. O Docker do sistema, se ainda existir, guarda cópias antigas: `docker context show` antes de publicar, gravar ou concluir que um dado sumiu.
- **O celular usa outra cópia do site:** mudança no front só chega ao Wi-Fi com `docker compose up -d --build wifi` (`docs/rodar-e-publicar.md`).
- **Mudança local do dono** (hoje, `frontend/angular.json`) não entra em commit; a guarda recusa.
