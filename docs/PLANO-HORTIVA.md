# Plano de construção do Hortiva

> **EXECUTADO em 18/12/2026.** Fases 0 a 8 feitas; pipeline verde no GitHub Actions. Sem publicação: o Hortiva não vai para produção (decisão do Felipe).
>
> **Pendências consolidadas** (detalhe em cada fase):
> - Decidir as diferenças de layout em relação ao protótipo: resultados abaixo do palco e parágrafo de apresentação (Fase 4).
> - Abrir no celular, instalar e testar em modo avião (Fase 7); ver a aba de cotações no celular (Fase 6).
> - Decidir com o Felipe: bolinha da curva sobre a da chegada na vista de cima (Fase 8, igual ao protótipo); rota para apagar projeto (Fase 5); nome de loja editado sem rede fora da fila e linha "Sem internet" só com o aparelho sem rede (Fase 7); item importado com a chave como nome (Fase 6).

Este plano é para uma sessão do Claude Code executar, fase por fase, no computador do Felipe, com a skill `executar-plano-faseado`. Cada fase termina com um critério de pronto verificável. Não avance para a fase seguinte sem cumprir o critério da atual e sem mostrar o resultado ao Felipe.

## Contexto

O Hortiva nasce de um protótipo que já funciona: um simulador 3D de espaço de cultivo, feito em um único arquivo HTML com JavaScript puro e three.js r128. O arquivo de referência está em `docs/referencia/simulador.html`. Ele é a especificação viva do produto: quando houver dúvida sobre um comportamento, abra o arquivo, procure a função correspondente e reproduza a regra, sem inventar outra.

O que o protótipo faz:

- monta um cômodo (comprimento, profundidade e pé-direito) e coloca nele canteiros, bancadas, estantes, arcos, jardins verticais, aquários, caixas d'água, tambores, bombas, canos, chuveiros, canos com furos, timers, luzes, janelas, vasos suspensos e placas de isopor;
- arrasta as peças no 3D, empilha uma em cima da outra (inclusive nos andares de bancadas e estantes), desliza as peças de parede ao longo da parede e liga canos entre peças com caminho ajustável;
- calcula o plano de corte de tábuas e caibros (empacotamento com desconto do corte da serra), os canos em barras, joelhos e luvas, o peso das peças cheias, a carga nos rodízios, a vazão e a altura que cada bomba precisa vencer e a lista de compras;
- valida o projeto e mostra avisos (cano sem saída ou chegada, água subindo sem bomba, bomba fraca, rodízio que não aguenta, peça fora do cômodo), cada aviso ligado à peça;
- tem uma aba de cotações com três lojas, seleção das peças cotadas e oito status por peça (em cotação, pedido feito, comprado, aguardando montagem, em montagem, montado, guardado, em uso);
- guarda o projeto inteiro como um JSON único no navegador, com exportar e importar.

### Formato do projeto (contrato que precisa continuar valendo)

```json
{
  "cfg": { "rw": 300, "rd": 200, "rh": 260, "th": 300, "tw": 30, "tt": 2.5, "ch": 300, "cs": 5, "pb": 600, "ipw": 100, "iph": 50, "kerf": 3 },
  "seq": 8,
  "objs": [ { "id": "o1", "type": "caixa", "name": "Canteiro", "x": 20, "z": 10, "y": 0, "L": 150, "W": 40, "H": 35, "st": 1 } ],
  "quotes": { "stores": ["Loja 1", "Loja 2", "Loja 3"], "prices": { "tabua|300x30x2.5": [35, "", ""] }, "mode": "all", "ids": [] }
}
```

Medidas em centímetros, exceto `kerf` (milímetros) e diâmetros de cano (milímetros). Os tipos de peça e os campos de cada um estão em `TYPES` e `FIELDS` no arquivo de referência. A regra de onde cada peça pode ficar e o que ela recebe está em `ALLOW`. Qualquer JSON exportado pelo protótipo precisa abrir no Hortiva sem perder nada (as migrações de campos antigos estão na função de carga do protótipo).

## Decisões de arquitetura

Registre cada uma como ADR em `docs/adr/` na Fase 0.

1. **Angular 21** no front, embora os repositórios irmãos estejam em Angular 20. Motivo: projeto novo, sem legado para migrar, aproveitando os signals e o controle de fluxo estáveis.
2. **Backend em camadas simples**, no molde dos projetos do Planuz, mas **sem Clean Architecture, sem CQRS, sem BuildingBlocks e sem bounded contexts**: API (apresentação), Application (orquestração), Domain (entidades e serviços de domínio) e Infra.Data (persistência), mais o Infra.Ioc para a injeção de dependência. Motivo: um contexto só, com regras de negócio no servidor que cabem em poucas entidades; as camadas a mais do Planuz não pagariam o custo aqui.
3. **Cálculos do simulador em TypeScript no front**, em `frontend/src/dominio`, sem nenhuma importação de Angular nem de three.js. O domínio C# cuida do que é do servidor: projeto, versões, catálogo, lojas e preços. Motivo: o 3D precisa recalcular avisos e lista de compras a cada arraste, sem ir ao servidor.
4. **three.js isolado numa camada de cena**: o 3D é uma projeção do estado, nunca a fonte dele. O componente Angular só entrega o estado e recebe eventos (peça clicada, arrastada, solta).
5. **ASP.NET Core 10 com PostgreSQL 16**, a mesma versão de .NET dos irmãos, guardando cada projeto como JSONB. Catálogo e preços ficam em tabelas normais.
6. **Docker Compose** para subir banco, API e front localmente com um comando.

## Estrutura

```
hortiva/
  backend/
    hortiva.slnx
    Directory.Build.props          net10.0, Nullable, ImplicitUsings, versão lida de VERSION
    src/
      Hortiva.API/                 apresentação: controllers, Program.cs, middleware
      Hortiva.Application/         orquestração: AppServices, DTOs, validadores
      Hortiva.Domain/              entidades, enums, serviços de domínio, interfaces de repositório
      Hortiva.Infra.Data/          EF Core + Npgsql, DbContext, configurações, migrations, repositórios
      Hortiva.Infra.Ioc/           registro de DI (AddHortiva)
    tests/
      Hortiva.Tests/               xUnit + Testcontainers
  frontend/                        Angular 21
    src/dominio/                   TypeScript puro: tipos, regras, cálculos e validações
    src/app/                       molde do Planuz em português: nucleo, layout, paginas, compartilhado, tema
    src/app/paginas/simulador/cena/  camada three.js
  docker/
  docs/
    adr/
    referencia/simulador.html
  docker-compose.yml
  VERSION
  CLAUDE.md
```

### Dependências entre os projetos .NET

| Projeto | Referencia |
|---|---|
| `Hortiva.Domain` | nada |
| `Hortiva.Application` | `Domain` |
| `Hortiva.Infra.Data` | `Domain` |
| `Hortiva.Infra.Ioc` | `Application`, `Infra.Data` |
| `Hortiva.API` | `Application`, `Infra.Ioc` (nunca a `Infra.Data` direto) |

Um teste de arquitetura em `Hortiva.Tests` cobra essa tabela.

### Domínio C#

- **Entidades:**
  - `Projeto`: id, nome, dados (JSONB), versão, dono (previsto para o login), criado_em, atualizado_em;
  - `ProjetoVersao`: id, projeto, dados (JSONB), criado_em;
  - `Loja`, `ItemCatalogo` e `Preco` (item, loja, valor, data).
- **Serviços de domínio:**
  - versionamento: concorrência otimista pela versão e instantâneo gravado a cada salvamento;
  - importação: valida o contrato do JSON do protótipo (`cfg`, `objs`, `seq`, `quotes`) sem recalcular as regras do simulador;
  - cotação: menor preço por item e total por loja.
- **Interfaces de repositório** no `Domain`, implementadas na `Infra.Data`.

## Fases

### Fase 0: repositório e governança

> **[x] Feita em 18/12/2026.** Governança, `CLAUDE.md`, as 6 ADRs em `docs/adr/`, README, `VERSION` (0.1.0) e `.gitignore`.

- O repositório público `hortiva` já existe no GitHub (felipemarcianodev), vazio.
- Governança de IA trazida do Planuz e adaptada ao Hortiva: `.claude/` (hooks, skills e agentes de segurança) e o `CLAUDE.md`. O hook e a skill de pt-BR vêm sem alteração do meu-portfolio, que é a fonte.
- `.githooks/commit-msg` ligado com `git config core.hooksPath .githooks`.
- Registrar as ADRs da seção "Decisões de arquitetura".
- `README.md` com o objetivo do projeto e como rodar, `VERSION` e `.gitignore` (.NET, Node, Angular).

**Pronto quando:** o primeiro commit passa pelos hooks da governança, sobe para a `main` e as ADRs estão escritas.

### Fase 1: esqueleto do backend

> **[x] Feita em 18/12/2026.** Solution, os cinco projetos, `Hortiva.Tests` (17 testes: arquitetura, domínio e integração com Postgres real), `Projeto` com JSONB, migration `Inicial` e `GET /api/health`.
>
> **Nota (diferença do plano):** a migration foi para a `Hortiva.Infra.Data`, não para a API. Na API, o atributo `[DbContext]` das migrations fazia a API depender da `Infra.Data`, e o teste de arquitetura recusou.
>
> - [x] Porta local do Postgres fixada em 5433 (o Planuz usa a 5432), confirmada na Fase 2.

- `backend/hortiva.slnx`, `Directory.Build.props` e os cinco projetos (`Hortiva.API`, `Hortiva.Application`, `Hortiva.Domain`, `Hortiva.Infra.Data`, `Hortiva.Infra.Ioc`), com as referências da tabela de dependências.
- `Hortiva.Tests` com xUnit e Testcontainers, mais o teste de arquitetura que cobra as dependências.
- `HortivaDbContext` com EFCore.NamingConventions (snake_case), a entidade `Projeto` com a coluna JSONB e a migration inicial (na `Infra.Data`).
- `GET /api/health`, que confere a conexão com o banco.
- `AddHortiva` no `Infra.Ioc`, chamado pelo `Program.cs`.

**Pronto quando:** `dotnet build backend/hortiva.slnx` dá 0 erros e `TestContainers=true dotnet test` fica verde, com o teste de arquitetura e um teste de integração do `/api/health` contra o Postgres real.

### Fase 2: infraestrutura local

> **[x] Feita em 18/12/2026.** `docker-compose.yml` na raiz com `hortiva-postgres` (5433), `hortiva-api` (5140) e `hortiva-web` (4210), Dockerfile da API, Angular 21 com a página inicial consultando `/api/health` pelo proxy, e o `smoke.py` (8 verificações OK).
>
> - [x] Porta do Postgres confirmada em 5433.
> - [x] Os testes do front rodam pelo `ng test` (builder do Angular com Vitest); a cobertura de `src/dominio` é medida por ele mesmo (`coverageInclude` no `angular.json`, `npm run test:cobertura`), sem `vitest.config.ts` próprio.

- `docker-compose.yml` com o PostgreSQL 16 (volume nomeado), a API e o front servido pelo `ng serve`, com proxy para a API. Containers com o prefixo `hortiva-`.
- Esqueleto do app Angular 21 em `frontend/`, com rotas vazias e uma página que consulta a saúde da API.
- Script `.claude/skills/verificar-docker/scripts/smoke.py` e o mapa de portas na skill `verificar-docker`.

**Pronto quando:** `docker compose up` sobe os três serviços, o front mostra a saúde da API e o smoke passa.

### Fase 3: domínio em TypeScript (a fase mais importante)

> **[x] Feita em 18/12/2026.** Domínio em `frontend/src/dominio` (15 módulos, API em `index.ts`), 124 testes, cobertura de 97,8% em instruções e 90,8% em ramificações. A fidelidade é provada por um **gabarito**: `frontend/ferramentas/gabarito/` roda o próprio protótipo no jsdom e grava as saídas esperadas de 12 fixtures (lista de compras, plano de corte, canos, avisos, pesos, rodízios, posições, migração, isopor e cotação), comparadas no `testes/gabarito.spec.ts`. Nenhuma divergência entre o porte e o protótipo.
>
> - [x] **Projeto real do Felipe** (critério obrigatório): 52 peças (estante, 4 tambores, 3 bombas, 4 canos, 31 placas de isopor e o resto do sistema); o gabarito do protótipo e o porte batem em tudo (lista de compras, planos de corte de tábuas e caibros, canos, pesos, rodízios, avisos e totais). O projeto é do Felipe e **não vai para o repositório público**: fica só na máquina, em `frontend/src/dominio/testes/local/` (ignorada pelo Git), e o `gabarito-local.spec.ts` compara quando a pasta existe (no CI ele é pulado). Para incluir outro projeto: salvar em `testes/local/fixtures/<nome>.json` e rodar `node ferramentas/gabarito/gerar.mjs`.
> - [x] A regra "sem framework" é cobrada por um spec que lê os arquivos (`regra-sem-framework.spec.ts`), porque o builder do Angular não oferece `import.meta.glob`.
>
> **Notas (protótipo vale):** os avisos não têm nível e saem todos como `nivel: 'aviso'`; os avisos de emenda não têm peça (`pecaId: null`) e se repetem, um por peça cortada; o aviso de emenda de caibro diz "comprimento da tábua", como no protótipo.

Portar do protótipo, função por função, para `frontend/src/dominio`, com tipos fortes:

- tipos `Projeto`, `Config`, `Peca` (união discriminada por `type`) e `Cotacao`;
- tabela `ALLOW` (onde cada peça fica e o que recebe);
- geometria: dimensões, altura, níveis de apoio de bancadas e estantes (`levels`), posicionamento das peças de parede (`place`);
- canos: caminho com saída e chegada em qualquer face, curva ajustável, altura da passagem e detecção de necessidade de bomba (`route`);
- cálculos: plano de corte com empacotamento e desconto da serra, canos em barras, joelhos e luvas, peso, rodízios, bombas (vazão mínima e altura), isopor recortado em volta das peças de parede, lista de compras (`compute` e `buyItems`);
- validações: cada aviso como uma regra separada que devolve `{ pecaId, nivel, texto }`;
- carga com migração de projetos antigos.

Testes unitários (Vitest) para cada cálculo e cada regra de aviso. Use como casos de teste os números que o protótipo produz: monte o mesmo projeto nos dois e compare a lista de compras, o plano de corte e os avisos. Um caso obrigatório é o projeto real do Felipe, que ele vai entregar como JSON exportado.

**Pronto quando:** a pasta não importa nada de Angular nem de three.js (regra cobrada por lint), a cobertura das regras e dos cálculos passa de 90% e, para o projeto real do Felipe, a lista de compras e os avisos batem com os do protótipo.

### Fase 4: front com o 3D

> **[x] Feita em 18/12/2026, falta a validação visual do 3D.** Cena three.js (hoje em `frontend/src/app/paginas/simulador/cena`) (projeção do `Resultado`, eventos `selecionar`, `alterar`, `menuPeca`, `menuSuperficie` e `escolhida`), store com signals e desfazer por instantâneos, painel com as abas Peças, Cômodo e Material, menu de contexto, modo de escolha, avisos, kit de aquaponia, isopor nas 3 paredes, importar e exportar. Operações de edição puras em `frontend/src/dominio/edicao.ts`. 223 testes no front, cobertura do domínio de 98% em instruções e 91% em ramificações; o simulador carrega por rota lazy (three.js num chunk de 668 kB).
>
> - [x] **Comportamento do 3D** validado pela suíte E2E no Chromium do CI (WebGL por SwiftShader): arrastar e empilhar em cada andar, peças de parede, bolinhas dos canos, menus por botão direito e toque longo.
> - [x] **3D conferido a olho em 18/12/2026**, lado a lado com o protótipo no mesmo exemplo, com a GPU de verdade (AMD Radeon, OpenGL 4.6): mesmas peças, posições, réguas e etiquetas. As cores saíam mais escuras porque o protótipo usa o three.js r128 (sem gerenciamento de cor e com luzes "legadas") e o app usa o r180; o palco agora desliga o gerenciamento de cor, usa saída linear e multiplica as luzes por π, e a madeira e o piso ficaram iguais.
> - [x] **Diferenças de layout em relação ao protótipo (decidido pelo Felipe em 18/12/2026: fica como está, organizado em abas, porque montar e cotar raramente acontecem ao mesmo tempo):** o protótipo mostra o resumo, os KPIs, o plano de corte, a lista de compras e as dicas abaixo do palco, e o app os pôs na aba Material; o cabeçalho do protótipo tem um parágrafo de apresentação que o app não tem.
> - [x] Sem WebGL, a tela mostra o aviso do protótipo ("Não foi possível carregar o 3D. As listas continuam funcionando.") e o painel segue funcionando; antes, a exceção derrubava a página inteira.
> - [x] Container do front com o usuário da máquina e imagem Debian, sem volume de root para o `node_modules`.
>
> **Notas (protótipo vale):** "Separar peças" e "Empilhar ao arrastar" ficaram de fora (empilhar sempre ligado, como o padrão do protótipo); o arraste do cano grava `ap`, `bp`, `wx` e `wz`, não `ry`; o layout lado a lado começa em 960 px, como no CSS do protótipo.

- Store com signals: o projeto, a peça selecionada, `avisos = computed(() => validar(projeto()))`, desfazer e refazer por instantâneos.
- Layout igual ao do protótipo: painel lateral com as abas Peças, Cômodo e Material, e o 3D ocupando o resto da tela. No celular, o 3D em cima e o painel embaixo.
- Camada de cena three.js: desenha a partir do estado, faz o raycast e devolve eventos. Reproduzir os comportamentos do protótipo:
  - arrastar com a peça flutuando e um marcador de onde vai cair, empilhando em peças e andares;
  - peças de parede (janela, jardim de painel, isopor, vaso suspenso, luz de parede) deslizando no plano da parede;
  - bolinhas de saída, curva e chegada nos canos;
  - menu de contexto por peça (botão direito e dedo segurado), com as opções vindas de `ALLOW`;
  - menu ao tocar em parede vazia e no piso, com as peças que cabem ali;
  - réguas pontilhadas e cotas da peça selecionada;
  - etiquetas de nome na frente de tambores, aquários e caixas d'água.
- Lista de avisos com o botão que seleciona a peça.
- Importar e exportar o JSON do protótipo, ainda sem servidor.

**Pronto quando:** um projeto importado do protótipo aparece igual no Hortiva, e os cenários de interação da Fase 8 funcionam à mão (validados com a skill `modo-frontend`).

### Fase 5: API e persistência

> **[x] Feita em 18/12/2026.** `ProjetoVersao`, serviços de domínio de versionamento e de importação, `ProjetoAppService`, unidade de trabalho com concorrência otimista (inclusive corrida: 6 PUTs simultâneos dão 1 sucesso e 5 conflitos), migration `Versoes` e `ProjetosController` com as 7 rotas. No front, `ProjetosApiService`, salvamento automático 2 s depois da última mudança, indicador de estado, lista de projetos e de versões com restaurar e aviso de conflito. Backend 94 testes, front 254.
>
> Validado de ponta a ponta com a API real no Docker: duas abas abrem o mesmo conteúdo, a segunda salva, a primeira recebe o conflito e carrega a versão do servidor; a versão 1 restaurada volta com os dados idênticos; importar o JSON do protótipo, 404 e 422 no formato combinado.
>
> - [x] Acrescentado ao contrato: 413 `corpo-muito-grande` acima de 5 MB.
> - [x] Exclusão de projeto: `DELETE /api/projetos/{id}` (204, ou 404 `nao-encontrado`), com as versões apagadas em cascata. No painel, cada projeto da lista tem um botão ✕ com confirmação; excluir o projeto aberto abre o mais recente dos que sobraram ou cria um projeto novo.

- Entidades `ProjetoVersao`, com a migration da fase.
- **Domain:** serviços de domínio de versionamento e de importação.
- **Application:** `ProjetoAppService` com listar, criar, abrir, salvar (com controle de concorrência pela versão), importar o JSON do protótipo, listar versões e restaurar uma versão, mais DTOs e validadores.
- **Infra.Data:** repositórios EF e mapeamento do JSONB.
- **API:** `ProjetosController` em `/api/projetos`. Salvar com versão velha devolve 409.
- Testes de integração com Testcontainers para cada caso de uso, inclusive o conflito de versão e a importação do projeto real do Felipe.
- No front: salvamento automático alguns segundos depois de cada mudança e a indicação de "salvo" ou "salvando".
- Login fica para depois. Nesta fase, um usuário só, mas com a coluna de dono já prevista.

**Pronto quando:** abrir o mesmo projeto em dois navegadores mostra o mesmo conteúdo, salvar com versão velha mostra o conflito e uma versão antiga pode ser restaurada.

### Fase 6: cotações e status

> **[x] Feita em 18/12/2026.** Decisão do Felipe: lojas e preços num **catálogo global** no backend (tabelas `lojas`, `itens_catalogo` e `precos`, migration `Catalogo`), valendo para todos os projetos; o status de cada peça e a escolha do que está em cotação continuam no JSON do projeto. O `quotes` do protótipo virou ponte: importar põe os preços no catálogo sem sobrescrever e só renomeia loja com nome padrão; exportar leva os preços do catálogo no formato do protótipo. Aba "Cotações e status" em `/cotacoes`, com o gabarito rodando o `renderQuotes` do próprio protótipo (5 cenários de preço × 3 modos, 15 casos; o porte bateu de primeira). Backend 162 testes, front 294, cobertura do domínio de 98,1% e 91,6%.
>
> Validado no navegador com a API real: preço digitado com vírgula gravado como 42,50 depois de 800 ms, loja renomeada, preço e nome de volta depois de recarregar, totais certos (14 tábuas × R$ 42,50 = R$ 595).
>
> - [x] Aba no celular (conferida em 390 e 360 px, como os aparelhos do DevTools): até 640 px, cada item da tabela de preços vira um cartão com os três preços lado a lado, e cada peça da tabela de status mostra o nome em cima e o status embaixo. No computador, nada muda.
> - [ ] Item criado pela importação de preços fica com a chave como nome até a aba gravar um preço dele.

- Backend: entidades `Loja`, `ItemCatalogo` e `Preco`, migration, serviço de domínio de cotação, AppService e endpoints (`/api/lojas`, `/api/precos`).
- Aba de cotações: três lojas com nome editável, preço por item, destaque do menor preço, seleção das peças cotadas (todas, só as em cotação ou escolhidas uma a uma) e os oito status por peça. Os status continuam no JSON do projeto (`st`).
- Opção do 3D "Só em cotação", que apaga as peças que já passaram dessa etapa.

**Pronto quando:** os totais por loja e o menor preço batem com o protótipo para o mesmo projeto.

> **Reorganização das pastas do front (18/12/2026):** a pedido do Felipe, o `frontend/src/app` passou ao molde do Planuz com nomes em português (`nucleo/servicos`, `nucleo/modelos`, `layout`, `paginas/<tela>`, `compartilhado/componentes`, `tema`). Só arquivos movidos, imports ajustados, tipos da API separados em `nucleo/modelos` e o `styles.scss` dividido em parciais, com CSS gerado idêntico.

### Fase 7: celular e sem internet

> **[x] Feita em 18/12/2026, falta conferir num celular de verdade.** PWA instalável (`@angular/service-worker`, manifest em pt-BR, ícones próprios), casca e todos os chunks em prefetch, `/api` fora do cache do service worker. Cópia local do projeto, do vínculo com o servidor e do catálogo no IndexedDB (`hortiva-local`), com migração automática do localStorage; preços digitados sem rede entram numa fila (o último valor de cada célula vence) e sobem quando a conexão volta. Aviso de versão nova com o botão "Atualizar". Front 313 testes.
>
> Validado no Chrome com o build de produção (`npm run servir:dist 4300`): com o servidor do front e a API desligados, a página abriu pelo service worker, o simulador mostrou a peça feita sem rede e o indicador "Sem conexão: guardado neste aparelho", e as cotações abriram com o catálogo guardado; ao religar, a peça chegou ao servidor como versão 2 e o preço da fila foi gravado no catálogo.
>
> - [ ] Abrir no celular, instalar e repetir o teste em modo avião.
> - [ ] A linha "Sem internet" do cabeçalho depende do sinal de rede do aparelho; com a rede no ar e só o servidor fora, aparece apenas o indicador de salvamento.
> - [ ] Nome de loja editado sem rede não entra na fila.

- PWA instalável.
- Cópia local do projeto no IndexedDB e sincronização quando a rede voltar, para usar na obra. O conflito de versão da Fase 5 decide o que fazer quando o servidor mudou enquanto o aparelho estava sem rede.

**Pronto quando:** o projeto abre no celular sem internet e as mudanças feitas sem rede sobem quando a conexão volta.

### Fase 8: qualidade e publicação

> **[x] Feita em 18/12/2026.** Pipeline verde no GitHub Actions: backend (162 testes, com Testcontainers), front (320 testes, cobertura do domínio de 98,1% e 91,6%) e 43 testes de ponta a ponta, sem instáveis. Os runs anteriores acharam 9 falhas de teste e 1 defeito real do app (a caixa do projeto em texto reescrita no meio de um colar), corrigido. Stack `docker/docker-compose.e2e.yml` (containers `hortiva-e2e-*`, front de produção pelo `frontend/Dockerfile`), Playwright com 43 testes em 9 specs (`frontend/e2e/specs`: arrastar e empilhar por andar, peças de parede, canos, menus por mouse e toque, isopor com recorte em volta da janela, rodízios e avisos, salvamento e conflito, cotações, sem rede), gancho de teste `window.__hortivaE2E` ligado só pela chave `hortiva-e2e` no localStorage, e `.github/workflows/ci.yml` com os jobs backend, frontend e e2e. Sem publicação: o Hortiva não vai para produção.
>
> - [x] **Uso (diferença do protótipo, aprovada pelo Felipe):** na vista de cima, a bolinha da curva ficava em cima da bolinha de chegada e pegava o arraste. Agora, quando ela cai em cima da saída ou da chegada (mesmo x e z), é desenhada afastada para o lado; o arraste guarda a distância até o ponto real da curva, então o cano não pula.

> **Decisões do Felipe (18/12/2026):** pipeline no **GitHub Actions**; o Hortiva **não vai para produção**, então a fase termina nos testes de ponta a ponta e no pipeline, sem deploy na VPS.

- Testes de ponta a ponta com Playwright, portando os cenários que validaram o protótipo:
  - arrastar e empilhar em cada andar de bancada e estante;
  - deslizar peças de parede;
  - ligar canos e ajustar o caminho;
  - menus de contexto por mouse e por toque;
  - isopor em parede inteira, com recorte em volta da janela;
  - rodízios e avisos.
- Stack `docker/docker-compose.e2e.yml` e a skill `rodar-e2e` ajustada a ela.
- Pipeline (decidir entre GitHub Actions, por ser repositório público, e Azure DevOps, como os irmãos) rodando os testes do backend, do domínio TypeScript e de ponta a ponta.
- Publicação na VPS em Docker, atrás do nginx que já serve o Planuz e o portfólio, seguindo as práticas de segurança do servidor. Antes da primeira publicação, rodar os agentes `seguranca-owasp-dotnet` e `seguranca-angular`.

**Pronto quando:** o pipeline passa no GitHub Actions (sem publicação, por decisão do Felipe).

## Planos complementares

- `docs/PLANO-ANDARES-E-VASO.md`: vaso separado do canteiro e andares de bancada (não existem no protótipo).
- `docs/PLANO-TANQUE-E-FILTROS.md`: tanque de cimento, sementeiras como filtro, circuito e animação da água (não existem no protótipo; decisão do Felipe em 24/12/2026).
- `docs/PLANO-CADERNO-E-MCP.md`: caderno de projetos, MCP, lembretes e login (não existem no protótipo; decisão do Felipe em 26/12/2026).

## Como trabalhar

- Uma fase por vez, com a skill `executar-plano-faseado`. No fim de cada uma, mostre ao Felipe o que mudou e o critério de pronto cumprido antes de seguir.
- Quando o protótipo e este plano discordarem num comportamento, o protótipo vale, e a diferença vira nota no plano.
- Commits pequenos, com mensagens em pt-BR seguindo o `CLAUDE.md`, sem assinatura de IA.
