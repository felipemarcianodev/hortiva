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

## Fase 2: mostrar na tela (EXECUTADO em 28/12/2026)

- [x] Quadro "Resistência" no editor da mesa de quatro pés: veredito em palavras, motivos, limite de peso, quanto cede e empurrão que tomba, com a mesa cheia e vazia.
- [x] Testa o que está em cima da mesa no desenho, com o peso e a posição de cada peça no comprimento e na largura, ou um exemplo: plantas, aquário de 40 L ou bacia de 80 L.
- [x] "O que melhora": até três mudanças que elevam o veredito, com o botão "Aplicar", que pode ser desfeito.
- [x] Limite mais apertado para aquário de vidro: vão/300 e até 2 mm, em estimativa. Não achamos norma para isso.
- [x] Ressalva quando a mesa tomba com menos de 10 kgf de empurrão.

O veredito é "não aguenta com segurança" quando a folga fica abaixo de 1,4 ou o peso passa de 120 kg, e "com ressalva" quando a folga fica abaixo de 2, a mesa cede demais ou tomba fácil. A chance de falha não aparece na tela.

### Pés no meio (28/12/2026)

- [x] Campo "Mais dois pés no meio" na mesa de quatro pés (`pmeio`; ausente, a mesa fica com quatro). O par encosta na travessa do meio e é preso como os outros, com calço e ripa embaixo.
- [x] Só aparece quando há pelo menos 70 cm entre os pés das pontas e espaço para a travessa comprida passar entre os dois do meio.
- [x] Compras, cortes, parafusos e passo a passo contam os seis pés. O passo a passo manda conferir se todos encostam no chão.
- [x] No cálculo, cada trecho entre pés é uma viga solta, com a parte do peso que cai nele. Com peso alto, como a bacia, é a conta mais severa: a peça inteira, apoiada em três pontos, trabalha de 10% a 21% menos. A exceção vista foi com pesos pequenos colados dos dois lados dos pés do meio: a peça inteira trabalha 19% mais, ainda longe do limite.

O limite de 120 kg pelas juntas continua o mesmo, sem ensaio.

## Fase 3: outras peças

- [ ] Bancada, estante, mesa de cavalete e andares do canteiro no mesmo motor, sem mudar o que bate com o protótipo.
- [ ] Pés altos (flambagem), parafusos, cisalhamento e balanço lateral, com um limite medido pela rigidez das juntas.

## Fase 4: comparar com a vida real

- [ ] Registrar o teste de carga: quanto pesou e quanto desceu.
- [ ] Ajustar o módulo da madeira daquela mesa pela flecha medida.

