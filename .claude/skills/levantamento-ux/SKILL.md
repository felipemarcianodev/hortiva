---
name: levantamento-ux
description: Faz o levantamento de melhorias de UX do Hortiva (análise estática do código, sem usuário real) e gera um PLANO FASEADO em `docs/ux/` pronto para a skill `executar-plano-faseado`. Use quando o usuário pedir "analise a UX", "levante melhorias de UX", "o que dá para melhorar nas telas", "auditoria de UX", ou antes de refatorar telas densas (20 ou mais elementos visíveis).
---

# Levantamento de UX → plano faseado

## Antes de começar
1. Ler o `CLAUDE.md` e o comportamento de referência em `docs/referencia/simulador.html`: o Hortiva
   reproduz o protótipo, e mudar o comportamento dele é decisão do Felipe, não melhoria de UX.
2. Definir o escopo com o usuário só se ele for ambíguo. "Qualquer melhoria" = o app inteiro (`frontend/`).

## Coleta (paralela, só leitura)
Até 3 agentes `Explore` (modelo sonnet) em paralelo, cada um com uma fatia:
- a cena 3D e as interações;
- o painel lateral (abas Peças, Cômodo e Material);
- cotações, avisos e o layout no celular.

Cada agente devolve linhas no formato:

`ID | tela/arquivo:linha | problema | evidência (trecho ou contagem) | sugestão concreta | risco | esforço (P/M/G) | impacto`

Checagens obrigatórias:
- affordance escondida (alça invisível, ação só no hover, ícone sem rótulo);
- interação só de mouse (sem pointer ou touch) e alvo pequeno no celular;
- estados de carregando, vazio e erro, e feedback depois de cada ação (salvo e salvando);
- consistência entre telas parecidas (cabeçalho, botões, modais, toasts);
- descoberta das funcionalidades (menus de contexto, peças que cabem em cada lugar);
- avisos: o usuário entende o problema e chega à peça com um clique?
- acessibilidade (aria-label, label, teclado, foco).

Métricas por tela: elementos visíveis ao mesmo tempo, profundidade máxima do DOM e número de botões primários visíveis.

## Classificação de risco
- **Baixo:** separador visual, espaçamento, tipografia, agrupar, rebaixar botão primário, affordance visível, feedback e estados, aria e labels.
- **Médio:** novo comportamento de interação, novos estados ou telas pequenas.
- **Alto (exige aprovação item a item):** esconder com toggle ou progressive disclosure, reordenar seções ou menus, mudar texto do produto, remover elemento, divergir do protótipo.

## Saída: `docs/ux/plano-ux-AAAA-MM-DD.md`
1. **Status** (PROPOSTA), escopo, fontes e data.
2. **Diagnóstico**: tabela de métricas por tela (antes) e os 10 principais problemas por impacto.
3. **Achados**: tabela completa com IDs. Não inventar: só entra o que tem evidência no código.
4. **Fases**: agrupar os achados por risco crescente e por área, de modo que cada fase seja commitável sozinha.
   - Fase 1 a N: baixo risco primeiro, depois médio. Cada fase lista IDs, arquivos prováveis, critérios de aceite, testes a ajustar e métricas-alvo.
   - **Última fase: "Alto risco — requer aprovação"**, com cada item separado e a pergunta a fazer ao usuário. Essa fase NÃO é executada sem aprovação explícita.
5. **Fora do escopo** (redesign visual, mudança de regra do simulador) e **riscos**.

Commit do plano: `docs(ux): plano de melhorias de UX (levantamento)`, em pt-BR e sem assinatura de IA.

## Depois
Mostrar ao usuário o resumo: principais problemas, fases e o que exige aprovação. Se ele pedir a execução, seguir a skill **`executar-plano-faseado`**.
