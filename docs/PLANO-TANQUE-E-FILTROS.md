# Plano: tanque de cimento, sementeiras como filtro e água em movimento

> **EXECUTADO** em 24/12/2026 (fases 0 a 4) e em 26/12/2026 (fases 5 e 6). Pendências no fim.

> Pedido do Felipe em 24/12/2026, aprovado no mesmo dia para execução até a última fase. Funcionalidade nova, que **não existe no protótipo**: cada diferença em relação ao `docs/referencia/simulador.html` está registrada aqui como decisão do dono.
> Execução fase a fase com a skill `executar-plano-faseado`. Portões em cada fase: `npm run build`, `ng test` com o piso de 90% em `src/dominio`, gabaritos sem divergência e `tsc` dos E2E limpo. O backend não muda, porque não valida os tipos de peça.

## Objetivo

1. **Tanque de cimento** para peixes, moldado num canteiro ou em tábuas novas, com litros, peso e lista de materiais.
2. **Sementeiras como filtro**, empilhadas (vertical) ou lado a lado (horizontal), com lã, argila expandida ou pedras.
3. **Circuito da água** calculado a partir das bombas, dos canos e das pilhas.
4. **Animação** dos peixes e da água, guiada pelo circuito.

## Diferenças em relação ao protótipo (aceitas)

- O protótipo não tem tanque, sementeira, circuito nem animação.
- **JSON com tanque, sementeira, mesa, palete, caixote ou tampo não abre direito no protótipo.** O caminho contrário continua valendo: todo JSON do protótipo abre no Hortiva sem perder nada.
- Os avisos novos só aparecem em projetos com as peças novas; os projetos do protótipo mantêm os mesmos avisos, conferidos pelos gabaritos.

## Fases

### Fase 0: registro

- [x] Este plano e a nota em `docs/PLANO-HORTIVA.md`.

### Fase 1: tanque de cimento

- [x] Peça `tanque`: medidas externas, espessura, folga no topo, massa comum ou leve, ferrocimento ou contramolde.
- [x] Litros até a borda e litros úteis, peso vazio e cheio, carga sobre a bancada e os rodízios.
- [x] Compras: cimento, areia, agregado leve, tela, impermeabilizante atóxico, lona e tábuas do molde.
- [x] Molde: usar o vão interno de um canteiro, sem cobrar tábuas novas.
- [x] Avisos: parede fina, peso acima do suportado, água rasa, cura e pH.
- [x] Recebe bomba, luz e canos, e serve como tanque dos peixes no botão de recirculação.

**Pronto quando:** o tanque de 138 × 48 × 30 cm mostra uns 150 L até a borda e 122 L úteis, e os materiais entram na lista de compras.

> **Feita em 24/12/2026.** 453 testes do front; cobertura do domínio de 98,5% (instruções) e 92,6% (desvios). Conferida no Chrome, com o tanque no chão e sobre uma bancada.
>
> - **Números (estimativas, em `constantes.ts`):** massa comum de 2,1 kg/L no traço 1:3; massa leve de 1,3 kg/L; perda de 10%; impermeabilizante a 3 kg/m².
> - **Parede mínima:** 2,5 cm no ferrocimento com massa comum; 3 cm na massa leve ou com contramolde.
> - **Água rasa:** o aviso sai abaixo de 25 cm de profundidade, então o tanque padrão, com 22 cm, já mostra o aviso.
> - **Cura e pH:** a orientação fica sempre no editor e vira aviso nos status "Para montar", "Montando" e "Montado".
> - **Bancada e estante:** a capacidade do tampo passa a ser estimada, mas o aviso só sai quando há um tanque ou uma sementeira em cima, para não mudar os projetos do protótipo.

### Fase 2: sementeiras como filtro

- [x] Peça `sementeira`: medidas, recheio (vazia, lã, argila expandida ou pedras) e altura do recheio.
- [x] Empilhada ou lado a lado, ligada por cano.
- [x] Botões que montam o filtro completo, com um reservatório de água livre no fim.
- [x] Água retida, peso molhado, capacidade de vazão e itens de compra.
- [x] Avisos: bandeja sem saída, bomba em bandeja com recheio e bancada sobrecarregada.

**Pronto quando:** os dois arranjos são montados com um toque e não geram avisos no projeto vazio.

> **Feita em 24/12/2026.** 474 testes do front; cobertura do domínio de 98,6% (instruções) e 93,0% (desvios). Os dois arranjos foram conferidos no Chrome, a partir do projeto vazio e sem avisos.
>
> - **Números (estimativas):** vazão de 4.000 L/h por m² na lã, 6.000 na argila e 10.000 nas pedras; água entre os grãos de 90%, 45% e 40%.
> - **Saída da água:** sem cano de saída, a bandeja pinga pelo fundo na peça de baixo (outra bandeja, tanque, aquário, caixa d'água ou tambor).
> - **Lugar da bomba:** uma bomba só. Com o tanque mais alto que a entrada do filtro, a água desce sozinha e a bomba fica no reservatório. Com o tanque baixo, o filtro vai para uma bancada, a bomba fica no tanque e a volta desce sozinha.
> - **Bomba:** a vazão cai em linha reta com a altura; o botão escolhe a menor bomba que ainda entrega a vazão mínima do tanque lá em cima.
> - **Apoios:** a altura das peças empilhadas passa a ser resolvida em até 6 níveis (o protótipo resolve 3).

### Fase 3: circuito da água

- [x] Função pura em `src/dominio` que devolve os trechos com água, o sentido e a vazão.
- [x] Trecho parado com o motivo: sem bomba, bomba fraca, sem água ou circuito aberto.
- [x] Aviso de vazão acima da capacidade do filtro.

**Pronto quando:** o circuito do exemplo, o da recirculação e os dois arranjos de filtro correm, e tirar a bomba para a água.

> **Feita em 24/12/2026.** 485 testes do front. O exemplo, a recirculação da Embrapa e os dois filtros correm; sem a bomba, todos param.
>
> - **Conta:** balanço de vazões em L/h, sem física de fluidos. A bomba divide a vazão entre os canos dela e perde com a altura; o que chega numa peça se divide igualmente entre as saídas que descem.
> - **Circuito aberto:** a água bombeada que termina num recipiente sem saída fica parada. Canteiro, jardim e vaso consomem a água, então regar não exige volta.
> - **Timer:** não entra na conta; o cano com timer aparece como ligado.
> - **Água que só desce de uma caixa cheia, sem bomba,** aparece parada, porque o circuito não a repõe.
> - **Avisos:** os do circuito só aparecem nos canos e bandejas ligados ao tanque ou à sementeira. Nos projetos do protótipo, o motivo aparece só ao lado do botão "Animar" (Fase 4).

### Fase 4: animação

- [x] Peixes no aquário e no tanque, água nos canos, caindo no recipiente e pingando entre as bandejas.
- [x] Botão "Animar", desligado por padrão, sem redesenho contínuo enquanto estiver desligado ou com a aba oculta.

**Pronto quando:** a animação é conferida no Chrome com os dois arranjos.

> **Feita em 24/12/2026.** 496 testes do front; cobertura do domínio de 98,7% (instruções) e 92,9% (desvios). Os dois arranjos foram conferidos no Chrome, no computador e em tela de 390 px, com cerca de 20 quadros por segundo sem placa de vídeo. Com a animação desligada, a cena volta a não pedir quadros.
>
> - **O que se vê:** gotas dentro dos canos, a queda na chegada, seis pingos por bandeja e os peixes. Canos e tanque ficam translúcidos enquanto a animação está ligada.
> - **Velocidade:** as gotas andam entre 25 e 90 cm/s na tela, conforme a vazão. É uma representação, não física de fluidos.
> - **Peixes:** um a cada 15 L, de 1 a 8, ou o número do campo "Peixes na animação" (até 40). É escolha visual, não cálculo de lotação.
> - **Estado da água:** com a animação ligada, uma linha acima dos botões diz se a água corre ou por que está parada.

### Fase 5: pés, bancada e passo a passo da montagem

- [x] Pés de madeira ou de metalon no tanque e no aquário, com altura, perfil, quantidade e recuo.
- [x] Tanque que passa da borda da bancada, com o máximo de cada lado e o apoio mínimo.
- [x] Aba "Montar" e botão "Como montar" em todas as peças, com desenho, material, ferramentas e andamento.

> **Feita em 26/12/2026**, a pedido do Felipe. Não existe no protótipo.
>
> - **Campos novos no JSON:** `pe`, `peh`, `pesm`, `pesf`, `pen` e `perec` (pés) e `mont` (passos já feitos). Projeto sem eles não muda.
> - **Balanço máximo:** 20,7% do comprimento de cada lado, o ponto em que uma viga com carga por igual tem o mesmo esforço no meio e em cima do apoio. O apoio mínimo fica em 58,6%: um tanque de 5 m pede uns 2,93 m. O vidro do aquário não pode passar da borda.
> - **Base com pés:** a capacidade é o menor valor entre vigas (flexão e flecha de vão/500), travessas e pés (esmagamento e flambagem). A quantidade automática é a menor que aguenta o peso.
> - **Cura:** 10 dias úmidos, como na cartilha de cisternas do MDS, que também usa o traço 1:2; mais a espera de 28 dias que o app já pedia.
> - **Estimativas:** quantidades de parafusos e buchas e capacidade da base são estimativas, sem projeto de engenheiro.

### Fase 6: mesa, paletes e caixotes para montar livremente (EXECUTADA em 26/12/2026)

> Pedido do Felipe em 26/12/2026. Não existe no protótipo.

**6.1 Peças novas**

- [x] Peça `palete`: comprimento, largura, altura e espessura das ripas. Padrão de 70 × 70 × 7 cm; outras medidas, como 100 × 120 cm, são digitadas.
- [x] Peça `caixote`: caixote de madeira ripada, com medidas, posição (boca para a frente, para trás, para cima ou para baixo) e cor.
- [x] Os dois aparecem no 3D com as ripas, no grupo "Mesas e bases", e entram na cotação e na lista de compras por unidade.

**6.2 Montagem livre**

- [x] Empilhar e encostar paletes e caixotes em qualquer arranjo, com encaixe nas bordas do vizinho ao arrastar.
- [x] Botão "Repetir", que cria fileiras e andares de uma vez (por exemplo, 3 × 2 caixotes).
- [x] Caixote com a boca para a frente recebe peças dentro, como uma prateleira.

**6.3 Base de paletes ou caixotes**

- [x] O tanque, o aquário, o canteiro e a bancada podem ficar em cima de várias peças juntas. Antes, cada peça tinha um apoio só.
- [x] Botão "Pôr sobre paletes" e "Pôr sobre caixotes", que calcula quantos cabem embaixo e monta a base.
- [x] O limite de sobra da Fase 5 passa a valer para o conjunto, e o app avisa quando há vão sem apoio no meio.
- [x] Carga estimada por palete e por caixote, com aviso. Caixote com água em cima pede reforço: tampo por cima e caibro nos cantos.

**6.4 Passo a passo**

- [x] Receita na aba "Montar": lixar, tratar a madeira, unir as peças, nivelar, reforçar e pôr rodízios.
- [x] Cuidado com palete usado: procurar o carimbo HT (tratado com calor) e recusar o MB (brometo de metila), por causa das plantas e dos peixes.

**6.5 Mesa de cavalete**

- [x] Peça `mesa`: comprimento, largura, altura e distância da ponta até o cavalete. A espessura do tampo é a da tábua do projeto.
- [x] Estrutura: dois cavaletes, cada um com dois montantes juntos, uma travessa em cima e um pé deitado no chão, unidos por uma travessa comprida presa entre os montantes. Tampo de tábuas no comprimento.
- [x] Serve de base para tanque, aquário, canteiro, vaso, tambor e bandejas, com o limite de sobra da Fase 5.
- [x] Carga própria: tampo entre os cavaletes, ponta em balanço, montantes e risco de tombar de lado, porque o apoio fica no meio da largura.
- [x] Reforço opcional para peso com água: terceiro cavalete, montantes afastados e mãos-francesas.
- [x] Plano de corte, parafusos e passo a passo: cavaletes, travessa comprida, tampo e acabamento.

**6.6 Caixotes empilhados com tampo (acréscimo do Felipe durante a execução)**

- [x] Caixotes empilhados com a boca para fora guardam coisas dentro e servem de pé para o que fica em cima.
- [x] Peça `tampo`: tábua envernizada, em três acabamentos, apoiada em vários caixotes ou paletes.
- [x] Botão "Ilha de caixotes com tampo": 3 × 2 caixotes e um tampo de 160 × 36 cm.

**Pronto quando:** uma mesa de 150 × 70 cm recebe uma peça em cima, mostra quanto aguenta e tem corte e passo a passo; um tanque de 150 × 70 cm fica em cima de 2 paletes de 70 × 70 cm, com 5 cm de sobra em cada ponta e a carga conferida, e uma ilha de 3 × 2 caixotes é montada com um toque e tem passo a passo.

**Decisões e estimativas:**

- O JSON continua com um apoio por peça (`apoio`). Quando ele é palete ou caixote, os outros com o topo na mesma altura e embaixo da peça também contam, e o peso é dividido pela área de contato.
- "Pôr sobre caixotes" monta dois andares com a boca para fora e liga o reforço quando o peso pede. O vidro do aquário fica apoiado por inteiro.
- O vão aceito entre apoios separados é de 40 cm (2 cm sob o aquário).
- As cargas da mesa, do palete e do caixote são estimativas pela flexão da madeira, não ensaio. O caixote com a boca para cima usa 60 kg fixos.
- O aviso de mesa que pode tombar de lado aparece acima de 100 kg com os montantes juntos.
- Campos novos: `cav`, `montantes`, `maos`, `boca`, `cor` e `ref`. O backend não mudou.

### Calor no tanque (EXECUTADO em 26/12/2026)

> Pedido do Felipe em 26/12/2026: saber se a água esquenta rápido e o que ajuda a segurar. Não existe no protótipo.

- [x] O editor do tanque mostra quantos graus a água sobe numa tarde quente, na sombra e no sol, e quanto muda com isopor por fora e sombrite.
- [x] O aviso de água rasa diz que o tanque serve para guppy (lebiste) e pede sombra e termômetro.

O cenário é de 6 horas com o ar 10 °C acima da água. A conta usa a massa da água e do cimento, a troca de calor pela superfície e pelas paredes e, no sol, 400 W/m² absorvidos em média. Os coeficientes são típicos, não medidos.

### Peças de dentro do aquário (EXECUTADO em 26/12/2026)

> Pedido do Felipe em 26/12/2026: colocar areia, plantas, tronco e esconderijo no aquário comum e no de cimento, com animação, para ter a ideia do todo. Não existe no protótipo.

- [x] Peças novas: `areia`, `plantagua` (lemna, musgo de java, anúbia, samambaia de java, rabo-de-raposa e valisnéria), `tronco`, `toca` (pedras, casca de coco, vaso de barro e cano), `aquecedor` e `esponja` (filtro).
- [x] Cada uma fica dentro de um aquário ou tanque de cimento (campo `em`, como a bomba), em cima da areia e sem sair da água. A posição é em % do vão (`px` e `pz`), então ela acompanha a mudança de tamanho do tanque.
- [x] Arrastar move dentro da água e passa a peça para outro aquário ou tanque. Excluir o recipiente leva junto o que está dentro.
- [x] Com "Animar" ligado, as plantas balançam, a lemna deriva, o filtro solta bolhas e a luz do aquecedor pulsa. Os peixes nadam acima da areia.
- [x] O cimento fica translúcido quando a peça selecionada está dentro dele.
- [x] Lista de compras, passo a passo, peso da areia e das pedras no recipiente e consumo de energia do aquecedor e do compressor de ar.
- [x] Avisos: areia alta demais, lemna em mais da metade da superfície, peça que não cabe ou sai da água e aquecedor fora da medida.

Campos novos: `tq`, `px`, `pz`, `giro`, `especie`, `cob` e `temp`. O backend não mudou. São estimativas: 1,5 kg por litro de areia, perto de 1 W por litro no aquecedor e 30% do dia ligado.

### Sifão de limpeza (EXECUTADO em 26/12/2026)

- [x] Peça `sifao`: tubo na água, mangueira por cima da parede e balde no chão, no lado que tiver lugar (campo `lado`).
- [x] O balde é arrastado no 3D para qualquer lugar livre do chão, com a mangueira junto (`lado` livre, `baldex` e `baldez` a partir do centro do recipiente).
- [x] Na animação, a sujeira sai do fundo, sobe pelo tubo e cai no balde com a água.
- [x] Passo a passo de uso, lista de compras e avisos: balde sem lugar no chão e aquário baixo demais para a água descer sozinha.

### Filtro de jardineira em 3 partes (EXECUTADO em 26/12/2026)

> Pedido do Felipe em 26/12/2026: uma jardineira só, dividida em manta, argila expandida e mídia biológica, em cima do tanque. Substitui a ideia de três jardineiras na parede, descartada no mesmo dia. Não existe no protótipo.

- [x] Botão "Filtro de jardineira em 3 partes": jardineira sobre duas ripas na parte de trás do tanque ou aquário, bomba, subida de 20 mm e um cano em pé que devolve a água direto no tanque.
- [x] Formato de jardineira na sementeira (47,5 × 17,5 × 15,5 cm e 8,5 L no kit), com pé e lados inclinados, e recheios "mídia biológica" e "dividida em 3".
- [x] A primeira divisória deixa a água passar por baixo e a segunda, por cima. Se a manta entupir, a água passa por cima da primeira e não cai fora.
- [x] Registro da bomba em %, para a vazão não passar do que o recheio deixa correr.
- [x] Lista de compras e passo a passo, com teste de vazamento e o cuidado com silicone em polipropileno.

Campos novos: `forma` e `ripas` na sementeira e `reg` na bomba. O backend não mudou. A vazão dos recheios é estimativa.

### Plantas no canteiro (EXECUTADO em 26/12/2026)

> Pedido do Felipe em 26/12/2026: plantas e flores no canteiro, balançando na animação, com escolha de ter ou não uma frutífera. Não existe no protótipo.

- [x] Campo "Plantas no desenho" no canteiro: verduras e flores (o padrão), só verduras, só flores ou só terra.
- [x] Campo "Frutífera": nenhuma, morango, tomate-cereja, pimenta ou limoeiro anão.
- [x] As plantas respeitam o andar de cima e deixam livre o lugar de vasos e de outras peças. Sob a tampa e no canteiro que serve de molde, nada nasce.
- [x] É só desenho: não muda peso, avisos nem lista de compras, e o toque passa pelas plantas.

Campos novos: `horta` e `fruta` no canteiro. O backend não mudou.

### Montar a partir do material que a pessoa tem (EXECUTADO em 26/12/2026)

> Pedido do Felipe em 26/12/2026: informar o tipo e a medida do material bruto e receber as etapas, com o preparo de cada material. Não existe no protótipo.

- [x] No passo a passo do tanque e das peças de madeira, a lista "Montar a partir do material que eu tenho": tábua de obra, tábua aplainada, compensado ou MDF, caibro e isopor, com medidas e quantidade.
- [x] Plano de corte por tábua ou placa, com desenho, letra em cada pedaço, serra descontada e aproveitamento das sobras.
- [x] Etapas novas de preparo e de corte: a tábua de obra é lixada e o isopor, não. O molde e a caixa de dentro do tanque passam a usar os pedaços cortados.
- [x] A lista de compras traz só o que falta além do que a pessoa tem.

Campo novo: `bruto` na peça, uma lista de `{ t, L, W, e, n }`. O backend não mudou.

> **Corrigido em 27/12/2026.** No canteiro, na bancada e na estante, cada pedaço usava uma tábua só dele, e o plano dizia que o material bastava mesmo quando faltava. O tanque não tinha o erro. Agora os pedaços dividem as mesmas tábuas, com teste por tipo de peça.

### Animação ligada por padrão e tela como a pessoa deixou (EXECUTADO em 26/12/2026)

- [x] A tela abre com "Animar" ligado para quem nunca mexeu; depois vale a última escolha.
- [x] O aparelho lembra as opções da vista, a aba do painel, os grupos abertos, o passo de mover, os filtros de projetos e do caderno e, por projeto, a câmera e a peça selecionada. Fica no navegador, fora do projeto e do servidor.
- [x] A faixa do circuito da água só aparece quando o projeto tem cano.

### Toque na peça selecionada (CORRIGIDO em 27/12/2026)

- [x] Tocar no meio da peça já selecionada a girava em 90°: o anel de giro passa por trás dela e recebia o toque. Agora o anel só vale onde está à vista.
- [x] Com o menu do dedo segurado aberto, mover o dedo não arrasta mais a peça.

### Girar tambor e caixa d'água (EXECUTADO em 27/12/2026)

- [x] Tambor e caixa d'água giram pelos quatro lados, e a etiqueta e a tampa acompanham. Antes o giro era gravado, mas nada mudava no desenho.
- [x] Aquário, tanque e sementeira de lados iguais também levam a etiqueta ao girar.
- [x] Vaso e jardim de parede não mostram mais o botão "Girar", que não tinha efeito neles. O jardim muda de lado pelo campo "Parede".
- [x] No celular, o botão que gira a tela com um dedo passou a se chamar "Girar vista", para não ser confundido com o "Girar" da peça.

Diferença para o protótipo: 180° e 270° só existem nas peças redondas, e o protótipo aceita o arquivo sem mudar o espaço que elas ocupam.

### Guia do molde duplo (EXECUTADO em 26/12/2026)

- [x] O passo a passo do contramolde explica o acabamento liso, a massa com aditivo, os tacos de massa, o travamento da caixa de dentro e como pôr a massa no vão estreito.
- [ ] Parede em sanduíche (cimento, isopor e cimento): o app ainda não calcula.

### Base de lajotas (EXECUTADO em 26/12/2026)

> Pedido do Felipe em 26/12/2026: pôr o tanque sobre lajotas e escolher quantos andares.

- [x] Peça `lajota`: base com lajota furada, tijolo maciço ou bloco de concreto, de 1 a 6 andares.
- [x] Controle "Pôr sobre lajotas" no tanque, aquário, canteiro, tambor e outros, com o número de andares. Com a peça já em cima, ele muda os andares.
- [x] Quantidade de lajotas na lista de compras, peso, passo a passo por andar e avisos de peso e de pilha solta acima de 40 cm.

A carga aceita é de 0,5 kg por cm² da base: é uma estimativa conservadora, não ensaio. Campo novo: `tijolo`.

### Churrasqueira de tijolos (EXECUTADO em 28/12/2026)

> Pedido do Felipe em 28/12/2026: criar uma churrasqueira com um tipo de material só, o tijolo maciço.

- [x] Peça `churrasqueira`: base cheia, fundo, dois lados e uma fiada na frente, de tijolo maciço de 5 × 9 × 19 cm com juntas de 1 cm, mais a brasa e a grelha.
- [x] Largura e profundidade de 10 em 10 cm (meio tijolo) e alturas em fiadas de 6 cm. As juntas saem desencontradas e os cantos, amarrados.
- [x] Tamanho padrão de 100 × 50 × 72 cm, com a grelha a 60 cm do chão (o Felipe pediu 70 cm de altura; com fiadas de 6 cm, a mais próxima é 72).
- [x] Gira pelos quatro lados, para a boca não ficar contra a parede.
- [x] Lista de compras com tijolos, cimento, cal, areia, argamassa refratária e grelha; peso total e por m²; passo a passo da obra aos primeiros fogos.
- [x] Com "Animar" ligado, a brasa pulsa, as chamas tremem abaixo da grelha e a fumaça sobe até 70 cm acima dela, ou até o teto. É só visual, não cálculo de calor.
- [x] Avisos de carvão em lugar fechado e de madeira, plástico ou isopor a menos de 150 cm.

A grelha fica em quatro pilaretes que sobem desde o piso da brasa. Tijolo saindo 10 cm da parede foi descartado: a regra americana de alvenaria limita essa saliência a uns 3 cm numa parede de 9 cm, e sem carga. Um tijolo atravessado amarra cada pilarete na parede a cada quatro fiadas; junto dele, a junta se alinha por até três fiadas.

Campos novos: `fbase`, `fpar` e `fgre` (fiadas da base, das paredes e do piso da brasa até a grelha) e `ceu` (fica ao ar livre). O protótipo não conhece a peça, e um projeto com ela pode não abrir direito lá.

Estimativas: tijolo de 1,6 kg (os anúncios vão de 1,1 a 1,7 kg), perda de 10%, massa seca de 2 kg por litro, traço 1:2:8 com 195 kg de cimento por m³, 1,8 kg de argamassa refratária por litro de junta. A distância de 150 cm vem do manual de uma churrasqueira a carvão portátil (Weber). A preferência por mais de 3 m é prudência, baseada nos 10 pés da NFPA 1, que as fontes citam com escopos diferentes. O tijolo comum gasta na parte da brasa, e as fichas das argamassas refratárias falam só de tijolo refratário.

- [ ] Conferir na obra o peso de um tijolo do lote e se a argamassa comprada aceita tijolo comum e junta de 1 cm.

### Mesa de quatro pés desmontável (EXECUTADO em 28/12/2026)

> Pedido do Felipe em 28/12/2026: desenhar a mesa que ele vai montar com tábuas e caibros reaproveitados, para bacia, isopor e plantas, com os pés desmontáveis.

- [x] Modelo novo da peça `mesa`, no campo "Modelo". Sem o campo, a mesa continua de cavalete, como antes.
- [x] Tampo de tábuas com espessura própria, quadro de ripas em pé, travessas a cada 35 cm no máximo, quatro pés de 5 × 5 cm e travessas baixas em H.
- [x] Pés presos por parafusos passantes M6, com um calço embaixo da ripa comprida que leva o peso.
- [x] Lista de compras com as ripas e as ferragens. A opção "Já tenho as tábuas e os caibros" tira essa madeira da lista; as ripas continuam nela.
- [x] Carga própria, aviso de peso, aviso de tombamento e passo a passo com teste de carga de 48 horas.

Campos novos: `modelo` (`pes`; vazio é cavalete), `et` (espessura das tábuas), `ntab` (tábuas no tampo) e `tenho`. O protótipo não conhece a peça `mesa`.

Segunda versão, no mesmo dia, com o que o Felipe já tem: `quadro` (ripa de 2,5 × 10, caibro de 5 × 5 ou perna de 3), `recl` e `recw` (recuo do quadro em cada ponta e em cada lado) e `pisa` (ripa no chão, mais larga que a mesa, contra o tombamento). As sobras do corte dos pés viram os calços.

A carga aceita vem do módulo de resistência (`docs/PLANO-RESISTENCIA.md`), com teto de 120 kg por causa das juntas, que não têm cálculo nem ensaio. O aviso de tombamento, com altura acima de duas vezes a largura da base, é critério de prudência.

- [ ] Medir a flecha da mesa montada no teste de carga e comparar com a estimativa.

### Bacia de plástico (EXECUTADO em 28/12/2026)

> Pedido do Felipe em 28/12/2026: a bacia precisa de animação e de escolher o que vai dentro (peixe, planta ou terra), com o filtro e o sifão com balde, para substituir o tanque de cimento por enquanto.

- [x] Peça nova `bacia`, redonda ou oval e mais estreita embaixo, com a água, a areia e os peixes acompanhando o formato.
- [x] Campo "O que vai dentro": água com peixes, água com plantas ou terra. As plantas aparecem no desenho e balançam.
- [x] Com água, recebe bomba, jardineira do filtro, sifão com balde e as peças de dentro do aquário. Com terra, não recebe, e avisa se alguma ficou lá dentro.
- [x] Na mesa, só o fundo da bacia conta como apoio.
- [x] Lista de compras, terra adubada, peso, passo a passo e aviso do filtro apoiado na borda de plástico.

Campos novos: `conteudo` (`peixes`, `plantas` ou `terra`) e `fd` (comprimento do fundo; vazio vale 75% da boca). O protótipo não conhece a peça, e um projeto com ela pode não abrir direito lá.

Estimativas: aba de 1,9 cm de cada lado e fundo de 75% da boca, escolhidos para uma bacia de 75 × 71 × 27,6 cm dar os 80 L do anúncio; bacia vazia de 2,5 kg; terra de 1,3 kg por litro, como no canteiro. Não há dado do fabricante sobre a carga que a borda aguenta.

- [ ] Medir o fundo da bacia e testar a borda com a jardineira cheia de água.

### Arrastar a tela (CORRIGIDO em 28/12/2026)

> Pedido do Felipe em 28/12/2026: clicar numa área sem objeto e puxar a tela para um lado e para o outro, como antes.

- [x] No computador, a pedido do Felipe em 29/12/2026, o mouse na área vazia gira o 3D e Ctrl + arrastar move a tela, mesmo começando em cima de uma peça. O botão direito também arrasta. No celular, um dedo continua arrastando.
- [x] O menu do botão direito só abre com o clique parado, sem aparecer quando a vista é puxada.
- [x] O arraste acompanha o que está debaixo do dedo ou do mouse, também com uma peça ampliada.
- [x] "Girar vista" aparece só no celular e sempre abre desligado. Antes, ligado sem querer, ficava guardado no aparelho.

No celular, a falha não foi reproduzida no navegador de teste; a causa provável é o "Girar vista" guardado como ligado.

- [x] Testado pelo Felipe em 28/12/2026.
- [x] O zoom não atravessa mais a parede, o piso nem a peça: para a 25 cm da peça apontada e a 160 cm da parede ou do piso lisos, para a tela não parecer vazia (29/12/2026).

### Material da mesa: o que tenho e o que falta (29/12/2026)

> Pedido do Felipe em 29/12/2026: saber o material que a mesa leva e o que falta comprar. O material tem que ser a composição real do objeto, e o que não conta não deve aparecer.

- [x] Quadro "Material desta mesa" no editor: cada parte de madeira com a medida, quantas a mesa leva e quantas faltam, a lista do que comprar e os cortes de cada barra.
- [x] Quantidade de pés e de tábuas que a pessoa já tem, no lugar de marcar só "tudo" ou "nada".
- [x] Suporte no chão com a mesma madeira dos pés, para comprar um tipo só.
- [x] A aba Material mostra só o que falta comprar. A peça com pedido feito, comprada, montada ou em uso sai da conta e volta em "Projeto inteiro, com o que já tenho". Também dá para ver só a peça selecionada.

Campos novos: `tenpes`, `tentab` e `pisam`. O `tenho` antigo continua valendo para toda a madeira.

### Pendências gerais

- [ ] As peças de dentro da água não evitam umas às outras, e o peixe pode atravessar um tronco alto.
- [ ] Comparar a estimativa de calor com a temperatura medida no tanque.
- [ ] Conferir na obra a capacidade da base e as quantidades de parafusos do passo a passo.
- [ ] Conferir na prática a carga da mesa, dos paletes e dos caixotes antes de pôr água em cima.
- [ ] O tampo envernizado não tem cálculo próprio de carga; só a sobra e o vão são conferidos.
- [ ] Conferir a fluidez num celular de verdade.
- [ ] Caixa d'água e tambor são opacos, então os peixes só aparecem no aquário, no tanque e na bacia.
- [ ] Medir na obra o peso da massa leve e a vazão real dos recheios, que hoje são estimativas.
