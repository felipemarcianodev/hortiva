# Domínio do simulador

TypeScript puro: tipos, regras, cálculos e validações portados de `docs/referencia/simulador.html` (Fase 3 do plano).
Esta pasta **não importa** Angular, three.js nem nada do navegador (ADR-003); o spec `regra-sem-framework.spec.ts` cobra isso.

## API pública (`index.ts`)

`carregarProjeto`, `calcular`, `itensDeCompra`, `validar`, `pecasDaCotacao`, `subconjuntoDaCotacao`, `cortarIsoporEmVolta`, `cobrirComIsopor` e `resumir`. Nenhuma delas muta a entrada.

## Arquivos

- `tipos.ts`, `constantes.ts`, `util.ts`: tipos, tabelas do protótipo (TAMB, PUMPS, TYPES, FIELDS...) e `fmt`.
- `geometria.ts`, `partes.ts`, `posicionamento.ts`: pegada, altura, níveis, apoio, peças físicas e posição das peças presas.
- `canos.ts`: rota dos canos. `calculos.ts`: volume, bomba, peso, rodízios e plano de corte.
- `avisos.ts` e `calcular.ts`: regras de aviso e o cálculo completo. `compras.ts`: lista de compras.
- `carga.ts`: abertura do JSON com migração. `cotacao.ts`, `isopor.ts`, `resumo.ts`.
- `testes/`: fixtures e gabaritos gerados pelo próprio protótipo.

O JSON do protótipo é o contrato de dados: as chaves (`cfg`, `objs`, `rw`, `L`, `W`, `H`...) não mudam. Os campos das peças são `any` de propósito, porque as fórmulas dependem das coerções do protótipo (`+o.x||padrão`).
