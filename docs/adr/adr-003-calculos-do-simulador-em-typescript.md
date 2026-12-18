# ADR-003: Cálculos do simulador em TypeScript no front

**Data:** 2026-12-18
**Status:** Aceita
**Contexto:** Onde ficam as regras e os cálculos do simulador

---

## Contexto

O protótipo (`docs/referencia/simulador.html`) calcula, no navegador, o plano de corte, os canos, o peso, a carga nos rodízios, as bombas, a lista de compras e os avisos. Esses números mudam a cada peça arrastada: a tela precisa deles na hora.

Havia três caminhos: cálculos só no front, só no backend (a tela chamaria a API a cada mudança) ou nos dois lados (cada regra mantida duas vezes).

## Decisão

Os cálculos e as regras de aviso ficam em **TypeScript puro**, em `frontend/src/dominio`, sem importar Angular, three.js nem nada do navegador, cada um com teste no Vitest.

O domínio C# (`Hortiva.Domain`) cuida do que é do servidor: projeto, versões, concorrência, importação do JSON, catálogo, lojas e preços. O backend valida o contrato do JSON, mas não recalcula as regras do simulador.

## Consequências

### Positivas

- A tela responde na hora, sem ida ao servidor durante o arraste.
- Funciona sem internet (Fase 7) com as mesmas regras.
- Uma fonte só para cada regra.

### Negativas

- O servidor confia nos números que o cliente mostra: um relatório oficial gerado no servidor exigiria portar as regras ou rodar o TypeScript lá.
- A regra "o domínio não importa framework" precisa de lint para não se perder.
