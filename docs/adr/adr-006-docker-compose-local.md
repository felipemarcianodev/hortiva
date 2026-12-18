# ADR-006: Docker Compose para o ambiente local

**Data:** 2026-12-18
**Status:** Aceita
**Contexto:** Como subir o Hortiva na máquina de desenvolvimento

---

## Contexto

O Hortiva precisa de PostgreSQL, da API e do front. Os irmãos usam Docker Compose, e a máquina do dono roda vários projetos ao mesmo tempo, o que pede containers com nomes que não colidam.

## Decisão

Um `docker-compose.yml` na raiz sobe o PostgreSQL 16 (volume nomeado), a API e o front servido pelo `ng serve` com proxy para a API. Todos os containers usam o prefixo `hortiva-`. O smoke test fica na skill `verificar-docker`.

## Consequências

### Positivas

- Um comando sobe tudo, com o banco igual ao de produção.
- Nomes com prefixo evitam mexer em containers de outros projetos.

### Negativas

- O `ng serve` dentro do container é mais lento para recarregar que na máquina; no dia a dia, o front pode rodar fora do Docker.
