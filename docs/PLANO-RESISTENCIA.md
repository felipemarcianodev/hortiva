# Plano: análise de resistência

> Pedido do Felipe em 28/12/2026: saber por cálculo, e não por palpite, se uma peça aguenta o peso, e receber sugestões de melhoria.

O módulo calcula vigas de madeira, chance de falha e tombamento. Ele não substitui um engenheiro nem o teste de carga: não vê madeira podre, broca, nó grande, junta frouxa nem colagem ruim.

## Fase 1: motor de cálculo e mesa de quatro pés (EXECUTADO em 28/12/2026)

- [x] `resistencia.ts`: viga apoiada nas pontas, com carga num ponto ou espalhada, em qualquer posição; chance de falha; carga máxima; tombamento.
- [x] `analise-mesa.ts`: tensão, folga, chance e flecha das peças compridas, das travessas e do tampo; ponto mais fraco; mudanças testadas uma a uma, só com as que ajudam.
- [x] A carga aceita da mesa de quatro pés e o aviso de peso usam o motor, já descontado o peso da própria mesa. O aviso diz qual parte limita.
- [x] Conferência com as fórmulas clássicas (PL/4, PL³/48EI, wL²/8, 5wL⁴/384EI e carga fora do meio), com as leis de escala, com a tabela da normal e com um sorteio de 200 mil casos.

Premissas, em estimativa: classe C14 da EN 338 (14 MPa, que 95% das peças superam), variação de 30%, módulo de 6 GPa e fatores da NBR 7190-1:2022 para a classe de umidade 4 (0,42 para carga parada e 1,4 de segurança). A flecha final é três vezes a inicial, com limite de vão/200. Os valores da NBR vieram de reproduções acadêmicas, porque o texto oficial não foi aberto. Madeira reaproveitada não tem classe: a C14 só vale para peça sem podre, broca, rachadura nem nó grande.

A chance de falha serve para comparar opções e não deve aparecer na tela como promessa.

## Fase 2: mostrar na tela

- [ ] Quadro "Resistência" no editor da mesa: ponto mais fraco, folga em palavras (boa, justa ou insuficiente), quanto cede e empurrão que tomba.
- [ ] Usar o que está em cima da mesa no desenho, com o peso e a posição de cada peça.
- [ ] Limite mais apertado para aquário de vidro: vão/300 e até 2 mm, em estimativa. Não achamos norma para isso.
- [ ] Aviso quando a mesa tomba com menos de 10 kgf de empurrão.
- [ ] Lista "O que melhora", com botão que aplica a mudança e pode ser desfeito.

## Fase 3: outras peças

- [ ] Bancada, estante, mesa de cavalete e andares do canteiro no mesmo motor, sem mudar o que bate com o protótipo.
- [ ] Pés altos (flambagem), parafusos, cisalhamento e balanço lateral, com um limite medido pela rigidez das juntas.

## Fase 4: comparar com a vida real

- [ ] Registrar o teste de carga: quanto pesou e quanto desceu.
- [ ] Ajustar o módulo da madeira daquela mesa pela flecha medida.

