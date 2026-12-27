# Plano: aplicação e domínio no padrão de código

Traz os serviços de aplicação e de domínio do backend para `docs/padrao-de-codigo.md` (ADR-013), **sem mudar o comportamento**: mesmas rotas, mesmo JSON, mesmas mensagens e mesmo banco. Nenhuma fase cria migration.

## Regras de cada fase

1. Uma fase por vez, com a skill `refatorar-codigo`.
2. Portões: build com 0 avisos novos, todos os testes do backend verdes, `padrao-codigo.mjs conferir` e o agente `revisor-de-codigo`.
3. Falhou, corrige o código. Teste existente só muda quando cita um nome que mudou.
4. Verde: dívida registrada, este plano atualizado, commit e push na `main`. A fase seguinte só sobe com a CI da anterior verde.

## Ponto de partida, em 27/12/2026

| Regra | Backend | Frontend |
|---|---|---|
| Método com mais de 50 linhas | 2 | 19 |
| Nome fora do infinitivo | 67 | 488 |
| Nome com preposição | 26 | 234 |
| `class` que deveria ser `record` | 2 | não se aplica |

`Ok` e `Falha`, fábricas do `Resultado`, são exceção registrada.

## Fases

- [x] **0. Governança.** Norma, hook com testes, agente, skill, pre-commit, CI e ADR-013.
- [ ] **1. Base e catálogo.** FluentValidation, `CasoUso` no lugar do `try/catch` repetido, `Resultado` como `record`. `PrecoService`, preço dentro da entidade `ItemCatalogo` e importação de preços. *Pronto quando* `DefinirPrecoAsync` só orquestra.
- [ ] **2. Projetos.** `ProjetoService` cria, salva, restaura e importa, sempre com o instantâneo da versão e o caderno na mesma transação. *Pronto quando* o `ProjetoAppService` não cria entidade.
- [ ] **3. Caderno.** `CadernoService`; o `switch` do tipo de registro vira Strategy. *Pronto quando* tipo novo de registro não mexe no `AppService`.
- [ ] **4. Lembretes e e-mail.** `LembreteService` e o envio dividido em passos. *Pronto quando* cada passo do envio tem nome e a reserva continua gravada antes do e-mail.
- [ ] **5. Backup.** `BackupService` decide o que está pendente e quando avisar. *Pronto quando* a execução pendente está dividida e a cópia restaurada continua passando no teste.
- [ ] **6. Agentes e MCP.** `TokenAgenteService`, preferências e ferramentas do MCP divididas. *Pronto quando* os nomes e os esquemas das ferramentas são os mesmos.
- [ ] **7. Fechamento.** O que sobrar no backend, teste de arquitetura que cobra validador em toda requisição que grava, e a dívida do backend zerada.

## Fora deste plano

O frontend. O domínio do simulador é comparado ao protótipo pelos gabaritos e pede um plano próprio, começando por `passosDaPeca`, `parts` e `passosDoTanque`, os três maiores. Até lá, a dívida dele fica registrada e não pode aumentar.
