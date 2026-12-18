# ADR-005: Projeto guardado como JSONB no PostgreSQL

**Data:** 2026-12-18
**Status:** Aceita
**Contexto:** Persistência dos projetos do simulador

---

## Contexto

O projeto do protótipo é um JSON único (`cfg`, `seq`, `objs`, `quotes`) com dezenas de tipos de peça, cada um com campos próprios. Modelar cada tipo como tabela obrigaria uma migration a cada campo novo e uma tradução nos dois sentidos. Todo JSON exportado pelo protótipo precisa abrir no Hortiva sem perder nada.

## Decisão

Cada projeto é uma linha em `projetos`, com o documento inteiro numa coluna **JSONB**, mais nome, versão, dono e datas em colunas normais. Cada salvamento grava um instantâneo em `projeto_versoes`. Catálogo, lojas e preços, que são consultados e somados, ficam em tabelas normais.

Backend em **ASP.NET Core 10** com **PostgreSQL 16**, via EF Core e Npgsql, a mesma versão de .NET dos irmãos.

## Consequências

### Positivas

- O contrato do protótipo vale sem tradução: o que entra é o que sai.
- Campo novo de peça não exige migration.
- Versões e restauração saem de graça do instantâneo.

### Negativas

- Consultas dentro das peças (por exemplo, "todos os projetos com bomba") ficam mais caras e dependem de índice GIN.
- A validação do formato fica no código, não no esquema do banco.
