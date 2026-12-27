---
name: modo-frontend
description: Entra no modo frontend. Usa o plugin do Chrome (claude-in-chrome) para dirigir o Hortiva rodando localmente e validar pela interface real (o 3D, arrastar e empilhar peças, canos, menus de contexto, abas Peças, Cômodo, Material e Cotações, o layout no celular). Use quando o usuário pedir "entra no modo frontend", "abre no navegador", "testa na tela", "valida no Chrome", ou quando uma mudança de front só se confirma vendo a tela.
---

# Modo frontend: dirigir o Hortiva no Chrome

Operar o app real pelo navegador do usuário, via plugin **claude-in-chrome**, em vez de só mexer em
código. Build e testes verdes não mostram tela quebrada, cena 3D vazia nem interação de arrastar
quebrada: este modo mostra.

> Para conferir uma mudança sua sem ocupar o navegador do dono, use a skill `conferir-na-tela`, que também testa o toque e o
> tamanho de celular de verdade. Este modo é para quando ele quer ver ou quando os dados dele importam.

## Entrada no modo (sempre nesta ordem)

1. Carregar as ferramentas numa **única** chamada de ToolSearch:

   ```
   select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__navigate,
   mcp__claude-in-chrome__computer,mcp__claude-in-chrome__read_page,
   mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__tabs_close_mcp,
   mcp__claude-in-chrome__form_input,mcp__claude-in-chrome__find,mcp__claude-in-chrome__get_page_text
   ```

   Acrescente `read_console_messages` e `read_network_requests` para depurar, `javascript_tool` para
   ler o estado da cena e `gif_creator` se o usuário quiser gravação.
2. **`tabs_context_mcp` primeiro** (`createIfEmpty: true`). Se der o erro **"Browser extension is not
   connected"**, pare e peça a conexão ao usuário (seção abaixo); não tente contornar.
3. Garanta que o app está no ar com o código novo. Pergunte antes de subir o Docker, se o usuário não pediu.
   - **Banco**: `docker compose up -d` (Postgres do Hortiva).
   - **API local**: `dotnet run` no projeto `Hortiva.API`.
   - **Front**: `npm start` no `frontend/` (`ng serve` com proxy `/api`).
4. Para comparar comportamento, abra também o protótipo `docs/referencia/simulador.html`. **Quando
   os dois discordarem, o protótipo vale.**

## Como interagir

- **Painel lateral**: prefira refs a coordenadas (`find` ou `read_page`, depois clique por `ref`).
  Tire um screenshot depois de cada ação que muda a tela.
- **Cena 3D**: não há refs dentro do canvas. Use coordenadas a partir do screenshot e confira o
  resultado pelo painel (peça selecionada, cotas, avisos) ou pelo estado lido com `javascript_tool`.
- **Arrastar**: `left_click_drag` da peça até o destino. Confira o marcador de onde a peça vai cair
  e o empilhamento no andar certo.
- **Menu de contexto**: botão direito na peça; no toque, o dedo segurado. As opções vêm de `ALLOW`.
- **Nada de `alert` ou `confirm` nativos**: travam o plugin. Não clique em excluir projeto nem em
  restaurar versão sem pedido do usuário.
- **Larguras**: com a janela maximizada, `resize_window` não muda nada. Para simular celular
  (3D em cima e painel embaixo), limite a largura do `<body>` por JavaScript e tire o screenshot.
- Depois de duas ou três falhas seguidas na mesma ação, pare e pergunte.
- Feche as abas que abriu ao terminar.

## Limites

Este modo executa e valida pela interface; não declara bug corrigido sem ver a tela se comportando.
Se a validação exigir mudança de código, saia do navegador, altere, rode o build e os testes e volte
para validar.

Toque de verdade, PWA instalado e modo sem internet no aparelho **não** se reproduzem no Chrome do
PC: diga isso e peça o teste no celular. O PWA usa service worker: Ctrl+Shift+R (ou aba anônima)
antes de concluir que uma correção não funcionou.

## Conectar o plugin (uma vez por máquina)

Requisitos: plano Anthropic com login via `/login` (não funciona com API key) e Chrome, Edge ou Brave.

1. **Extensão**: instale pela Chrome Web Store
   (`https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn`) ou rode
   `claude --chrome` e aceite **Install extension**. Faça login no claude.ai com a mesma conta.
2. **Ligar na sessão**: inicie com `claude --chrome`, ou rode `/chrome` dentro da sessão e escolha
   **Enabled by default** (ou **Reconnect extension**, se já estava ligado).
3. **Permissão do site**: no ícone da extensão, em Permissões do Site, adicione `localhost`.
4. **Conferir**: `/chrome` deve mostrar **Status: Enabled** e **Extension: Installed**.

Documentação: `https://code.claude.com/docs/en/chrome.md`.
