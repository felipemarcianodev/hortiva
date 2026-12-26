# Hortiva

[![CI](https://github.com/felipemarcianodev/hortiva/actions/workflows/ci.yml/badge.svg)](https://github.com/felipemarcianodev/hortiva/actions/workflows/ci.yml)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

Simulador 3D de espaço de cultivo. Monte o cômodo, coloque canteiros, bancadas, estantes e um sistema de aquaponia com tambores, bombas e canos, e veja na hora o plano de corte da madeira, os canos e conexões, a bomba necessária, o peso nos rodízios, a lista de compras e a cotação em três lojas.

O projeto nasce de um protótipo em HTML e three.js, que continua sendo a especificação viva: `docs/referencia/simulador.html`.

## O que ele faz

- **Montagem em 3D:** cômodo com as medidas que você der, peças arrastadas e empilhadas com o dedo ou o mouse, vistas 3D, de cima, de frente e da peça escolhida, réguas e menus de contexto em cada peça.
- **Peças:** canteiros, vasos (redondo, quadrado ou garrafa PET), bancadas com rodízios, estantes, arcos, aquário, caixa d'água, tambores, bombas, canos com chuveiro e timer, luzes, jardim vertical e isopor na parede.
- **Canteiro com andares de bancada:** até 4 andares sobre estacas nos cantos, com reforço no meio, carga e capacidade estimada de cada andar, arco por fora, luz embaixo do andar ou presa na estaca, furo de drenagem com pingadeira e travamento em X. Avisa sobre tombamento, rodízios com água em cima e luz perto do furo ou da planta.
- **Aquaponia:** o cano é traçado sozinho entre os recipientes, com alças para mudar a saída, a curva e a chegada; o Hortiva conta joelhos, luvas e flanges e calcula a bomba pela altura e pela vazão.
- **Material:** plano de corte da madeira com a perda da serra, separado por seção (caibro, estacas e pingadeiras), lista de compras, peso de cada peça e carga em cada rodízio, com avisos ligados à peça que tem o problema.
- **Cotações e status:** preço de cada item em até três lojas, com o menor destacado e o total por loja, e o status de cada peça, de "em cotação" a "em uso". O catálogo de preços vale para todos os projetos. No celular, cada item vira um cartão com as três lojas lado a lado.
- **Projetos no servidor:** salvamento automático com histórico de versões, restauração de uma versão antiga, aviso quando duas abas mexem no mesmo projeto e exclusão com confirmação.
- **Sem internet:** instala como app (PWA), abre sem rede e envia as mudanças quando a conexão volta.
- **Aparência:** duas paletas de cores, Sálvia e Brisa, com claro e escuro. A escolha fica na sua conta.
- **JSON do protótipo:** importa e exporta o mesmo formato do protótipo, sem perder nada. Projetos com vaso ou andares de bancada usam campos que o protótipo não conhece.

## Stack

- **Front:** Angular 21 e three.js. Os cálculos do simulador ficam em TypeScript puro, testados com Vitest.
- **API:** ASP.NET Core 10 em camadas (API, Application, Domain, Infra.Data, Infra.Ioc).
- **Banco:** PostgreSQL 16, com cada projeto guardado como JSONB.
- **Login:** Keycloak próprio, com cada projeto visível só para o dono.
- **Wi-Fi de casa:** acesso pelo celular e pelo tablet, sem passar pela internet, ligado por padrão (`docs/wifi.md`).
- **Backup:** cópia diária cifrada no Backblaze B2, com restauração testada (`docs/backup.md`).
- **Ambiente:** Docker Compose.

## Como rodar

Na primeira vez, crie o `.env` com o seu login (detalhes em `docs/login.md`). O script também liga o acesso pelo Wi-Fi; para ficar só no computador, rode depois `bash docker/wifi.sh desligar`.

```bash
bash docker/preparar-env.sh
```

Depois:

```bash
docker compose up
```

- Front: http://localhost:4210
- API: http://localhost:5140/api/health
- PostgreSQL: localhost:5433 (usuário e banco `hortiva`)
- Login (Keycloak): http://localhost:4210/sso
- Celular e tablet, no mesmo Wi-Fi: o endereço que o script mostrou

Sem Docker para a API e o front: `dotnet run --project backend/src/Hortiva.API` e `npm start` em `frontend/`, com o Postgres e o Keycloak do compose no ar.

Testes: `dotnet test backend/hortiva.slnx` (precisa do Docker, por causa do Testcontainers) e `npx ng test --watch=false` em `frontend/`.

## Documentação

- Plano de construção, por fases: `docs/PLANO-HORTIVA.md`
- Decisões de arquitetura: `docs/adr/`
- Regras para quem contribui com IA: `CLAUDE.md`

## Segurança

O Hortiva foi feito para rodar na sua máquina: as portas do Docker escutam só em `127.0.0.1`, e a API exige login. O que ele protege e como relatar uma falha estão em [SECURITY.md](SECURITY.md).

## Contribuir

Commits em português do Brasil, no formato `tipo(escopo): descrição`. Depois de clonar, ligue a checagem de commit:

```bash
git config core.hooksPath .githooks
```

## Licença

[MIT](LICENSE).
