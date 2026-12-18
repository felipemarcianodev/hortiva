# Hortiva

Simulador 3D de espaço de cultivo. Monte o cômodo, coloque canteiros, bancadas, estantes e um sistema de aquaponia com tambores, bombas e canos, e veja na hora o plano de corte da madeira, os canos e conexões, a bomba necessária, o peso nos rodízios, a lista de compras e a cotação em três lojas.

O projeto nasce de um protótipo em HTML e three.js, que continua sendo a especificação viva: `docs/referencia/simulador.html`.

## Stack

- **Front:** Angular 21 e three.js. Os cálculos do simulador ficam em TypeScript puro, testados com Vitest.
- **API:** ASP.NET Core 10 em camadas (API, Application, Domain, Infra.Data, Infra.Ioc).
- **Banco:** PostgreSQL 16, com cada projeto guardado como JSONB.
- **Ambiente:** Docker Compose.

## Como rodar

O ambiente local é montado nas Fases 1 e 2 do plano. Quando estiver pronto:

```bash
docker compose up
```

## Documentação

- Plano de construção, por fases: `docs/PLANO-HORTIVA.md`
- Decisões de arquitetura: `docs/adr/`
- Regras para quem contribui com IA: `CLAUDE.md`

## Contribuir

Commits em português do Brasil, no formato `tipo(escopo): descrição`. Depois de clonar, ligue a checagem de commit:

```bash
git config core.hooksPath .githooks
```
