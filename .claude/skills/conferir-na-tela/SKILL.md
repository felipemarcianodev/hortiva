---
name: conferir-na-tela
description: Confere uma mudança de tela do Hortiva com fotos e com o estado da cena, num navegador sem janela, sem Docker, sem API e sem o Chrome do dono, no tamanho do celular e do computador. Use depois de mudar a cena 3D, o painel ou estilos, para reproduzir falha de teste de ponta a ponta e sempre que build e testes verdes não provem que a tela funciona.
---

# Conferir na tela

`frontend/ferramentas/tela.mjs` serve o build de produção numa porta livre, com um login de mentira, e abre o Chromium do
Playwright. Não toca em projeto nem em container do dono.

## Como usar

1. `cd frontend && npm run build`. A ferramenta mostra o **build**, não o código: sem build novo, a conferência é da versão velha.
2. Escreva o script no scratchpad, nunca no repositório:

   ```js
   import { abrirTela, CELULAR, COMPUTADOR } from '/caminho/do/repositório/frontend/ferramentas/tela.mjs';
   const { p, c, estado, avisos, fechar } = await abrirTela({ tela: CELULAR, projeto: { cfg: {}, seq: 100, objs: [
     { id: 'c1', type: 'caixa', name: 'Canteiro', L: 100, W: 40, H: 35, x: 100, y: 0, z: 80 }] } });
   const q = await p.evaluate(() => window.__hortivaE2E.pecaNaTela('c1', 'topo'));
   await p.touchscreen.tap(q.x, q.y);
   await p.waitForTimeout(700);
   console.log((await estado()).objs[0], await avisos());
   await p.screenshot({ path: '/caminho/do/scratchpad/foto.png' });
   await fechar();
   ```
3. **Abra a foto** com o Read. Um script que termina sem erro não prova que a tela está certa.

## O que conferir

- **Celular primeiro** (390 × 844): é onde o dono mais usa. Depois, o computador.
- O estado **antes e depois** de cada gesto, com posição e rotação: um toque não pode mudar a peça.
- Texto cortado, botão coberto, alvo menor que o dedo e a paleta escura.
- Toque de dois dedos e máquina lenta: `const cdp = await c.newCDPSession(p)`, com `Input.dispatchTouchEvent` e
  `Emulation.setCPUThrottlingRate`.
- Peça escondida em gaveta ou grupo fechado: `locator.evaluate(e => e.click())`.

## Limites

Não substitui a suíte de ponta a ponta (sem API, tudo que depende do servidor responde 404), nem o celular de verdade
(fluidez, app instalado, sem internet). Diga ao dono o que ficou sem conferir. Para ver o app com os dados dele, use a skill
`modo-frontend`.
