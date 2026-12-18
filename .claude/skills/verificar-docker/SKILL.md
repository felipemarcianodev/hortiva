---
name: verificar-docker
description: Smoke test do Hortiva rodando no Docker local. Recria os containers se preciso e confere por HTTP o que build e testes não pegam (front servido, rota profunda caindo no index, assets, /api/health com o banco, proxy do front para a API). Fecha com o checklist do que só o navegador confirma.
when_to_use: Antes de dar por pronta qualquer mudança em docker/, docker-compose, nginx, environments ou na conexão da API com o banco; quando o usuário pedir para subir o Docker para testar; ou quando algo funciona no build e nos testes, mas quebra ao abrir o app.
argument-hint: "[--rebuild]"
---

# Verificar o Hortiva no Docker

Build e `dotnet test` verdes **não** garantem que o app abre: os testes de integração não passam pelo
proxy do front nem pelo compose. Esta skill cobre esse vão.

> O Docker do Hortiva nasce na Fase 2 do `docs/PLANO-HORTIVA.md`. Nessa fase, escrever
> `.claude/skills/verificar-docker/scripts/smoke.py` (Python, só a biblioteca padrão, saída de uma
> linha por verificação e código 1 se algo falhar) e preencher o mapa abaixo com as portas reais.
> Enquanto o script não existir, fazer as verificações com `docker compose ps` e `curl`.

## Antes de começar

- O Docker precisa estar aberto. **Pergunte antes de subir** se o usuário não pediu: os containers
  consomem memória e CPU, e ele pode ter fechado o Docker de propósito.
- Nunca imprimir nem copiar valores de segredo do `.env`.

## Mapa do ambiente local (completar na Fase 2)

| Peça | Container | Porta no host | Observação |
|---|---|---|---|
| Front | `hortiva-web` | a definir | `ng serve` com proxy `/api` para a API |
| API | `hortiva-api` | a definir | `/api/health` confere a conexão com o banco |
| Postgres | `hortiva-postgres` | a definir | volume nomeado; projetos como JSONB |

## Verificações

| Verificação | O que pega |
|---|---|
| containers no ar | serviço caído ou unhealthy |
| front responde e serve os assets | build ou base href errados |
| rota profunda cai no index | F5 numa rota do Angular dá 404 |
| `/api/health` direto e pelo proxy do front | API fora, banco fora ou proxy quebrado |
| projeto de exemplo abre (a partir da Fase 5) | persistência ou contrato do JSON quebrados |

1. **Rodar** (na raiz do repositório): `python .claude/skills/verificar-docker/scripts/smoke.py --rebuild`.
   Sem `--rebuild`, testa o que já está no ar.
2. **Falhou?** Corrija a causa e rode de novo até tudo OK. Não dê a tarefa por pronta com falha.
3. **Checklist do navegador** (o script não substitui). Com as ferramentas do Chrome, faça você
   (skill `modo-frontend`); sem elas, entregue a lista ao usuário:
   - o front abre e o 3D aparece;
   - o console não mostra erros 404 nem de CORS;
   - abrir, mudar e salvar um projeto, e ver o "salvo" (a partir da Fase 5).
4. **Ao terminar**, se o usuário não for continuar testando, ofereça `docker compose stop` para liberar a máquina.

## Lembretes

- Limpeza de containers de teste (Testcontainers) **só pelo label** `org.testcontainers=true`, nunca
  pela imagem: o filtro por imagem também pega o Postgres do compose.
- O PWA tem service worker: peça Ctrl+Shift+R ou aba anônima antes de concluir que a correção não funcionou.
