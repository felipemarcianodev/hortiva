# Hortiva

Simulador 3D de espaço de cultivo. Monte o cômodo, coloque canteiros, bancadas, estantes e um sistema de aquaponia com tambores, bombas e canos, e veja na hora o plano de corte da madeira, os canos e conexões, a bomba necessária, o peso nos rodízios, a lista de compras e a cotação em três lojas.

O projeto nasce de um protótipo em HTML e three.js, que continua sendo a especificação viva: `docs/referencia/simulador.html`.

## Stack

- **Front:** Angular 21 e three.js. Os cálculos do simulador ficam em TypeScript puro, testados com Vitest.
- **API:** ASP.NET Core 10 em camadas (API, Application, Domain, Infra.Data, Infra.Ioc).
- **Banco:** PostgreSQL 16, com cada projeto guardado como JSONB.
- **Ambiente:** Docker Compose.

## Como rodar

```bash
docker compose up
```

- Front: http://localhost:4210
- API: http://localhost:5140/api/health
- PostgreSQL: localhost:5433 (usuário e banco `hortiva`)

Sem Docker para a API e o front: `dotnet run --project backend/src/Hortiva.API` e `npm start` em `frontend/`, com o Postgres do compose no ar.

Testes: `dotnet test backend/hortiva.slnx` (precisa do Docker, por causa do Testcontainers) e `npx ng test --watch=false` em `frontend/`.

## Documentação

- Plano de construção, por fases: `docs/PLANO-HORTIVA.md`
- Decisões de arquitetura: `docs/adr/`
- Regras para quem contribui com IA: `CLAUDE.md`

## Contribuir

Commits em português do Brasil, no formato `tipo(escopo): descrição`. Depois de clonar, ligue a checagem de commit:

```bash
git config core.hooksPath .githooks
```
