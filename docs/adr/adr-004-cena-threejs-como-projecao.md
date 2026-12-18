# ADR-004: three.js isolado numa camada de cena

**Data:** 2026-12-18
**Status:** Aceita
**Contexto:** Relação entre o 3D e o estado do projeto

---

## Contexto

No protótipo, o estado do projeto e os objetos do three.js convivem no mesmo arquivo, e parte do estado é lida da própria cena. Isso dificulta testar e faz o desfazer depender do que está desenhado.

## Decisão

O 3D é uma **projeção do estado, nunca a fonte dele**. A camada `frontend/src/app/paginas/simulador/cena/` recebe o projeto, desenha e devolve eventos (peça clicada, arrastada, solta, menu pedido). Quem muda o estado é a store com signals; a cena redesenha a partir dele.

## Consequências

### Positivas

- Desfazer e refazer viram troca de instantâneo do estado.
- Regras e cálculos testáveis sem WebGL.
- O three.js pode ser trocado ou atualizado sem tocar no domínio.

### Negativas

- Arrastar exige um estado provisório (a peça flutuando) separado do estado salvo, para não redesenhar tudo a cada movimento.
