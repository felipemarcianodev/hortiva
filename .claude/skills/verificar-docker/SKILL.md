---
name: verificar-docker
description: Publica o Hortiva no Docker local e no Wi-Fi de casa e faz o smoke test. Recria os containers se preciso e confere por HTTP o que build e testes não pegam (front servido, rota profunda caindo no index, assets, /api/health com o banco, proxy do front para a API, Wi-Fi com o último build, outro Docker na mesma máquina). Fecha com o checklist do que só o navegador confirma.
when_to_use: Antes de dar por pronta qualquer mudança em docker/, docker-compose, nginx, environments ou na conexão da API com o banco; quando o usuário pedir para subir o Docker para testar, para publicar no celular ou disser que o celular não abre ou mostra a versão antiga; depois de mudança no front que ele vai ver no aparelho; ou quando algo funciona no build e nos testes, mas quebra ao abrir o app.
argument-hint: "[--rebuild]"
---

# Verificar o Hortiva no Docker

Build e `dotnet test` verdes **não** garantem que o app abre: os testes de integração não passam pelo
proxy do front nem pelo compose. Esta skill cobre esse vão.

> O compose fica na raiz (`docker-compose.yml`, projeto `hortiva`). O script é `.claude/skills/verificar-docker/scripts/smoke.py` (só a biblioteca padrão).

## Antes de começar

- O Docker precisa estar aberto. **Pergunte antes de subir** se o usuário não pediu: os containers
  consomem memória e CPU, e ele pode ter fechado o Docker de propósito.
- Nunca imprimir nem copiar valores de segredo do `.env`.
- **Confira em qual Docker você está** (`docker context show`). A máquina do dono tem dois, o do sistema (`default`) e o
  Docker Desktop (`desktop-linux`), com containers e **bancos separados**. Abrir o Docker Desktop muda o contexto sozinho, e
  uma cópia antiga do Hortiva pode subir nele e ocupar as portas. Sinais: faltam o `hortiva-keycloak` e o `hortiva-wifi`,
  os containers têm data de criação antiga ou os projetos somem. Nada foi perdido: os dados estão no outro.
- Com cópia nos dois, **pergunte antes de parar ou apagar** qualquer uma. Para escolher sem mudar o padrão da máquina:
  `docker --context default compose up -d`.

## Mapa do ambiente local

| Peça | Container | Porta no host | Observação |
|---|---|---|---|
| Front | `hortiva-web` | `4210` | `ng serve` (Node 22, Debian, com o usuário da máquina) com proxy `/api` para a API (`proxy.conf.js`, variável `API_URL`); usa o `node_modules` da pasta `frontend` |
| API | `hortiva-api` | `5140` | `/api/health` confere a conexão com o banco; aplica as migrations ao iniciar |
| Keycloak | `hortiva-keycloak` | `8290` | login; o navegador usa `/sso` pelo front; exige o `.env` (`docker/preparar-env.sh`); dados no banco `keycloak` do mesmo Postgres |
| Wi-Fi | `hortiva-wifi` | `4211` (HTTPS) e `4212` (certificado) | perfil `wifi`; só no IP da rede de casa; serve uma **cópia do site feita no build da imagem** |
| Postgres | `hortiva-postgres` | `5433` | volume `hortiva-postgres`; projetos como JSONB |

Fora as do Wi-Fi, as portas só escutam em `127.0.0.1` e não colidem com as do Planuz. Fora do Docker, a API roda com `dotnet run` na mesma `5140` e o front com `npm start` na `4210`, usando o Postgres do compose.

## Publicar uma mudança

| O que mudou | No computador (4210) | No celular, pelo Wi-Fi (4211) |
|---|---|---|
| Front | sozinho: o `ng serve` lê a pasta | `docker compose up -d --build wifi` |
| Backend | `docker compose up -d --build api` | o mesmo comando: a API é uma só |
| `docker-compose.yml` ou `.env` | `docker compose up -d` | o mesmo comando |

Enviar para o GitHub não publica nada em casa. Depois do build do Wi-Fi, peça para **fechar e abrir o app** no celular: o
service worker mostra a cópia antiga na primeira abertura. O smoke test compara o `main-*.js` servido com o do último
`npm run build`; rode o build antes, senão a comparação é com um build velho.

## Verificações

| Verificação | O que pega |
|---|---|
| um Docker só com o Hortiva | cópia antiga em outro Docker ocupando as portas |
| containers no ar | serviço caído ou unhealthy |
| front responde e serve os assets | build ou base href errados |
| rota profunda cai no index | F5 numa rota do Angular dá 404 |
| `/api/health` direto e pelo proxy do front | API fora, banco fora ou proxy quebrado |
| login pelo proxy do front e API recusando quem não entrou | Keycloak fora, `/sso` sem proxy ou rota aberta |
| Wi-Fi responde e serve o último build | celular com a versão antiga ou IP do computador trocado |
| projeto de exemplo abre (a partir da Fase 5) | persistência ou contrato do JSON quebrados |

1. **Rodar** (na raiz do repositório): `python .claude/skills/verificar-docker/scripts/smoke.py --rebuild`.
   Sem `--rebuild`, testa o que já está no ar.
2. **Falhou?** Corrija a causa e rode de novo até tudo OK. Não dê a tarefa por pronta com falha.
3. **Checklist do navegador** (o script não substitui). Com as ferramentas do Chrome, faça você
   (skill `modo-frontend`); sem elas, entregue a lista ao usuário:
   - o front abre e o 3D aparece;
   - o console não mostra erros 404 nem de CORS;
   - o login aparece, entra e volta para a página pedida;
   - abrir, mudar e salvar um projeto, e ver o "salvo" (a partir da Fase 5).
4. **Ao terminar**, se o usuário não for continuar testando, ofereça `docker compose stop` (na raiz) para liberar a máquina.

## Lembretes

- O container do front roda com o usuário da máquina (`user` no compose) para não deixar `.angular` nem `node_modules` com dono root. Se aparecer `EACCES` no `ng serve` local, procure arquivos de root em `frontend/` (`find frontend -user root`) e apague-os com `docker run --rm -v "$PWD/frontend:/app" alpine rm -rf /app/.angular`.

- Limpeza de containers de teste (Testcontainers) **só pelo label** `org.testcontainers=true`, nunca
  pela imagem: o filtro por imagem também pega o Postgres do compose.
- O PWA tem service worker: peça Ctrl+Shift+R ou aba anônima antes de concluir que a correção não funcionou.
