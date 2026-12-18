# ADR-002: Backend em camadas simples, sem Clean Architecture

**Data:** 2026-12-18
**Status:** Aceita
**Contexto:** Organização do backend .NET do Hortiva

---

## Contexto

O Planuz organiza o backend em bounded contexts, cada um com Domain, Application, Infra e Infra.Ioc, mais BuildingBlocks compartilhados. O meu-portfolio vai além, com Clean Architecture e portas entre contextos.

O Hortiva tem um contexto só: projetos de cultivo, suas versões e a cotação de materiais. As regras pesadas do simulador ficam no front (ADR-003). Repetir a estrutura do Planuz traria pastas e projetos sem regra para guardar.

## Decisão

Cinco projetos, com o prefixo `Hortiva`, na solution `backend/hortiva.slnx`:

| Projeto | Papel | Referencia |
|---|---|---|
| `Hortiva.API` | Apresentação: controllers, middleware | `Application`, `Infra.Ioc` |
| `Hortiva.Application` | Orquestra o caso de uso: valida, chama domínio e repositórios, monta o DTO | `Domain` |
| `Hortiva.Domain` | Entidades, enums, serviços de domínio, interfaces de repositório | nada |
| `Hortiva.Infra.Data` | EF Core, `DbContext`, mapeamentos, migrations, repositórios | `Domain` |
| `Hortiva.Infra.Ioc` | Registro da injeção de dependência | `Application`, `Infra.Data` |

Sem CQRS, sem BuildingBlocks, sem bounded contexts e sem portas entre contextos. A API nunca referencia a `Infra.Data` direto. Um teste de arquitetura em `Hortiva.Tests` cobra a tabela.

## Consequências

### Positivas

- Menos projetos e menos cerimônia para um domínio pequeno.
- Mesmos nomes de camada do Planuz: quem conhece um, acha as coisas no outro.
- O teste de arquitetura impede que a simplicidade vire acoplamento.

### Negativas

- Se o Hortiva crescer para vários contextos (por exemplo, loja ou comunidade), a divisão por contexto terá de ser feita depois, com custo de migração.
