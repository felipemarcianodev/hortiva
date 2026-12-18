# ADR-001: Angular 21 no front

**Data:** 2026-12-18
**Status:** Aceita
**Contexto:** Versão do Angular do Hortiva, diferente da dos repositórios irmãos

---

## Contexto

Os repositórios irmãos (Planuz, MovePlus, Agendora, meu-portfolio) estão em Angular 20. O Hortiva nasce sem código nenhum: não há legado para migrar nem tela compartilhada com os outros projetos.

O simulador depende de estado reativo fino: a peça selecionada, os avisos recalculados a cada arraste e o desfazer e refazer. Signals e o controle de fluxo nativo dos templates resolvem isso sem biblioteca de estado.

## Decisão

O front do Hortiva usa **Angular 21**, standalone, com signals para o estado e o controle de fluxo nativo (`@if`, `@for`) nos templates.

## Consequências

### Positivas

- Começa na versão atual, sem uma migração de 20 para 21 logo depois.
- Signals e controle de fluxo estáveis, sem APIs em prévia no caminho principal.

### Negativas

- Um projeto fora da versão dos irmãos: componente copiado de lá pode precisar de ajuste.
- O que for aprendido aqui sobre o 21 precisa ser levado aos irmãos quando eles migrarem.
