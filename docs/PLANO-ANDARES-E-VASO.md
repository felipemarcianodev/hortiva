# Plano: vaso separado do canteiro e andares de bancada no canteiro

> **EXECUTADO** em 18/12/2026 (fases 1 a 6). Pendências no fim da Fase 6.

> Pedido do Felipe em 18/12/2026. Funcionalidade nova, que **não existe no protótipo**: cada diferença em relação ao `docs/referencia/simulador.html` está registrada aqui como decisão do dono.
> Execução fase a fase com a skill `executar-plano-faseado`. Portões em cada fase: build do backend (quando mudar), `npm run build`, `ng test` com o piso de 90% em `src/dominio`, gabaritos sem divergência e `tsc` dos E2E limpo.

## Objetivo

1. **Vaso** vira uma peça própria, comprada pronta, separada do **Canteiro** (hoje é uma peça só, "Canteiro ou vaso", calculada como caixa de madeira).
2. O **Canteiro** passa a receber **andares de bancada** sobre estacas nos cantos, com reforço no meio, carga livre em cada andar (terra, aquário, vasos, garrafas PET), arco, luzes, furo de drenagem com pingadeira e os avisos de segurança.

## Decisões do Felipe

- O andar de cima não se chama canteiro: é **andar de bancada**. O canteiro pode ter vários.
- **Estacas:** 4 nos cantos, de perna de 3 ou de outra madeira. A **seção é medida pelo Felipe e informada na peça**: o projeto pode ter estacas de seções diferentes. A seção dos caibros do cômodo (`cs`) continua valendo para o resto.
- **Reforço no meio:** a partir do 3º andar é obrigatório: no mínimo 2 estacas no meio (perna de 3 ou a metade dela, mais fina), em todos os andares. Abaixo disso, entra quando o peso pedir.
- **Carga de cada andar:** facultativa. O simulador calcula o peso e diz se a estrutura aguenta.
- **Arco:** pode ficar sobre a terra do canteiro, sobre um andar ou acima do último. Se houver andar acima dele, o arco vai **por fora** das estacas.
- **Luzes:** presas nas estacas ou embaixo de um andar, afastadas do centro.
- **Furo de drenagem** no andar, com **pingadeira** dos lados, para a água não pingar na lâmpada nem no fio.
- **Aquário** em cima do canteiro, num andar, para economizar espaço.
- **Layout em abas** (decisão anterior): nada muda na organização da tela.

## Diferenças em relação ao protótipo (aceitas)

- O protótipo não tem vaso, andares no canteiro, estacas, reforço, capacidade de carga, pingadeira nem os avisos novos.
- O rótulo "Canteiro ou vaso" vira "Canteiro".
- **JSON com vaso não abre no protótipo:** ele quebra ao procurar o rótulo de um tipo que não conhece. A regra do projeto é que o JSON **do protótipo** abra no Hortiva; o caminho contrário não é exigido. Projeto sem vaso e sem andares continua abrindo nos dois.
- Os campos novos do canteiro são ignorados pelo protótipo (ele preenche os que faltam e mantém os outros).

## Regras e números

### Vaso (tipo `vaso`)

| Campo | Chave | Padrão |
|---|---|---|
| Formato | `formato` | `redondo` (`redondo`, `quadrado`, `pet`) |
| Diâmetro ou lado (cm) | `D` | 30 |
| Altura (cm) | `A` | 25 |
| Material | `mat` | `plastico` (`plastico`, `ceramica`, `cimento`) |
| Posição e apoio | os de sempre | — |

- **Garrafa PET:** medidas fixas de uma garrafa de 2 L cortada (10 cm de diâmetro, 18 cm de altura); os campos de medida ficam sem efeito, como no jardim de PET.
- **Litros de terra:** redondo `π (D/2)² A × 0,85 / 1000`; quadrado `D² A × 0,85 / 1000`; PET 1,2 L. Somam no total de terra da lista de compras.
- **Peso:** terra a 1,3 kg/L (a mesma do canteiro) mais o vaso vazio: plástico 0,03 kg/L, cerâmica 0,5 kg/L e cimento 1,2 kg/L de volume do vaso; PET 0,05 kg.
- **Fica** no piso ou sobre canteiro, bancada, estante e andar de bancada. **Recebe** luz (o arco continua só em canteiro e bancada, como no protótipo).
- **Compras:** agrupado por formato, medida e material: "Vaso redondo de plástico de 30 cm". O PET vira "Garrafa PET de 2 L para vaso" (chave `vaso|pet`), separado da garrafa da torre de PET, porque a lista e a cotação não aceitam duas linhas com a mesma chave.
- **Sem rodízios** e sem plano de corte.
- **Migração:** a peça `caixa` continua sendo o canteiro. O menu da peça ganha "Transformar em vaso" (`D` = menor entre `L` e `W`, `A` = `H`, mantém nome, posição, apoio e status).

### Andares de bancada no canteiro (campos novos da peça `caixa`)

| Campo | Chave | Padrão |
|---|---|---|
| Andares de bancada (0 a 4) | `nband` | 0 |
| Vão entre os andares (cm) | `vao` | 40 |
| Estacas: largura × espessura (cm) | `esa`, `esb` | 7 × 7 |
| Reforço no meio | `meio` | desligado |
| Reforço: largura × espessura (cm) | `mea`, `meb` | 3,5 × 7 |
| Furo de drenagem nos andares | `furo` | desligado |

- **Geometria:** as 4 estacas ficam por dentro dos cantos, em pé sobre os caibros de baixo, e substituem os sarrafos de canto. O primeiro andar fica um vão acima da borda do canteiro; cada andar seguinte, um vão acima do anterior. Cada andar é um tampo de tábuas sobre um quadro de travessas de caibro (`cs`), como o tampo da bancada.
- **Estacas:** comprimento = do topo dos caibros de baixo até o tampo do último andar.
- **Reforço no meio:** 2 estacas no meio dos lados compridos, até o último andar, e uma travessa a mais em cada andar ligando as duas. O vão das tábuas cai pela metade.
- **Altura da peça:** passa a ir até o tampo do último andar.
- **Níveis de apoio:** "na terra do canteiro" e "no andar 1" a "no andar N". O que hoje fica sobre o canteiro (luz e arco) continua igual quando `nband` é 0.
- **Plano de corte:** as estacas e o reforço são cortados de barras do comprimento `ch`, separadas por seção. Cada seção diferente vira uma linha própria na lista de compras e um plano de corte próprio na aba Material: "Madeira 7 × 7 cm".
- **Recebe**, quando tem andares: aquário, vaso, tambor, caixa d'água, luz e arco.

### Capacidade de cada andar (estimativa)

- **Carga do andar:** a madeira do próprio andar mais o peso de tudo o que está apoiado nele (já com água e terra).
- **Flexão das tábuas do tampo:** carga distribuída sobre o vão livre (`L`, ou `L/2` com reforço no meio); tensão admissível do pinus de **80 kgf/cm²**, já com a margem; seção = largura do andar × espessura da tábua. Capacidade = `8 × 80 × W × tt² / (6 × vão)`.
- **Flecha:** com módulo de **100.000 kgf/cm²**, a flecha não passa de `vão / 200`.
- **Capacidade do andar** = o menor dos dois valores. Passou: aviso com o peso, a capacidade e a sugestão de reforço no meio (ou de reduzir a carga).
- A estimativa considera a carga espalhada; é para comparar opções e não substitui a conferência na montagem. Isso aparece no texto do aviso.

### Arco no canteiro com andares

- Campo novo do arco: `nivel` (0 = sobre a terra do canteiro, 1 a N = sobre o andar). Padrão: o último andar.
- Se houver andar acima do nível escolhido, o arco vai **por fora**: os postes ficam do lado de fora das estacas e o arco passa por cima do último andar.
- O aviso de passar do teto continua, com a altura nova.

### Luzes no canteiro com andares

- Opções novas em "Presa em": **embaixo do andar** (`fix: 'andar'`) e **na estaca** (`fix: 'estaca'`).
- Embaixo do andar: escolhe o canteiro (`sobre`), o andar (`nivel`) e o afastamento do centro (`afast`, padrão 1/4 do comprimento). A luz fica logo abaixo do tampo.
- Na estaca: escolhe o canteiro, qual estaca (`estaca`: 1 a 4, ou 5 e 6 no reforço) e a altura (`y`).
- O fio entra na conta do fio extensor como a luz de parede.

### Furo, pingadeira e avisos de segurança

- Com `furo` ligado, cada andar tem um furo de 2,5 cm no centro e duas pingadeiras (sarrafo de 2 × 2 cm no comprimento do furo + 10 cm de cada lado) embaixo do tampo. A pingadeira entra na lista de compras.
- **Avisos novos:**
  1. Luz embaixo de andar a menos de 15 cm (na horizontal) do furo de drenagem.
  2. Luz embaixo de andar que tem aquário ou vaso com terra: "use fio e luminária protegidos contra água".
  3. Canteiro com 3 ou mais andares sem reforço no meio.
  4. Andar acima da capacidade (regra acima).
  5. Tombamento: altura total maior que 3 vezes a menor medida da base, ou rodízios com andares ocupados por água.
  6. Travamento: canteiro com andares mais alto que 120 cm sem travamento lateral. Campo novo `trava` (travessa em X no fundo, ligado por padrão quando há 2 ou mais andares); entra no plano de corte em caibro (`cs`).
  7. Vão pequeno: peça apoiada num andar mais alta que o vão (a regra de vão que já existe passa a valer para os andares) e luz embaixo do andar a menos de 15 cm do topo da peça de baixo.
  8. Altura total (com arco e luz) passando do pé-direito: a regra de limite do cômodo que já existe cobre, com a altura nova.

## Fases

### Fase 1 — Vaso separado do canteiro
- [x] Tipo `vaso` no domínio: `TYPES`, `FIELDS`, `ALLOW`, pegada e altura, partes (peça visual), peso, litros de terra, compras e cotação.
- [x] "Canteiro ou vaso" vira "Canteiro"; botão de adicionar vaso no painel e no menu do piso.
- [x] Menu da peça: "Transformar em vaso", com teste da migração dos campos (o arco preso ao canteiro sai junto, porque vaso não recebe arco).
- [x] Cena: o vaso desenhado como cilindro ou caixa, com terra e planta, e a garrafa PET transparente.
- [x] Testes Vitest das regras (`vaso.spec.ts` e cena); gabaritos existentes sem divergência.
- [ ] Conferência na tela: fica para a Fase 6, na pilha isolada dos E2E (o Chrome do dia a dia abre o projeto real do Felipe, e mexer nele grava no servidor).
- **Pronto quando:** dá para adicionar um vaso, apoiá-lo numa bancada ou estante, ver o peso entrar nos rodízios, o vaso e a terra na lista de compras, e transformar um canteiro antigo em vaso; os gabaritos continuam batendo.

### Fase 2 — Andares e estacas
- [x] Campos `nband`, `vao`, `esa`, `esb`, `meio`, `mea`, `meb` no canteiro. Os padrões só entram na peça quando ela ganha andares, para o canteiro antigo continuar idêntico (inclusive no gabarito da migração).
- [x] Partes: estacas, reforço, travessas e tampos; sarrafos de canto e tampa saem quando há andares.
- [x] Altura, níveis de apoio ("na terra do canteiro", "no andar 1"...) e o que o canteiro recebe com andares (`oQueRecebe`, no lugar do `ALLOW` fixo).
- [x] Plano de corte e compras separados por seção de madeira ("Madeira 7 × 7 cm"); estaca com a seção do caibro do cômodo vai para o plano dos caibros. Aba Material com o plano de cada seção e o total de barras para as estacas.
- [x] Cena: estacas, quadros e tampos saem das partes de madeira, desenhados como os caibros e as tábuas.
- [x] Menu e editor: andares de 0 a 4; com andares, vão e reforço aparecem e sarrafos e tampa somem.
- O **vão** é medido de superfície a superfície (da borda do canteiro ao tampo do andar 1, e de tampo a tampo), como os andares da estante; a regra de vão que já existe avisa quando a peça apoiada não cabe.
- **Pronto quando:** um canteiro com 2 andares e estacas de 7 × 7 mostra as estacas no 3D, recebe um aquário no andar 1, e a lista de compras traz "Madeira 7 × 7 cm" com o plano de corte próprio; canteiro sem andares fica idêntico ao de antes (gabaritos).

### Fase 3 — Peso e capacidade
- [x] Carga por andar e capacidade (flexão e flecha), com e sem reforço (`cargasDosAndares`). O vão das tábuas é o comprimento menos as duas laterais e uma estaca (de centro a centro das estacas), e cai pela metade com o reforço.
- [x] Avisos 3 (3 andares sem reforço) e 4 (acima da capacidade), com a sugestão certa para quem já tem reforço.
- [x] Peso dos andares somado nos rodízios do canteiro (a madeira e as peças apoiadas já entram no peso).
- [x] Editor do canteiro mostra a carga e a capacidade de cada andar.
- Conferido à mão no teste: canteiro de 150 × 40 cm com tábua de 2,5 cm aguenta uns 105 kg por andar (manda a flecha); com reforço, uns 386 kg (manda a flexão). O aquário de 100 L (uns 142 kg com a madeira do andar) passa sem reforço e fica dentro com ele.
- **Pronto quando:** um andar de 150 cm com aquário de 100 L passa do limite sem reforço e fica dentro com reforço, com os números conferidos à mão no teste.

### Fase 4 — Arco e luzes nos andares
- [x] Campo `nivel` do arco e o arco por fora quando há andar acima: os postes ficam um caibro para fora de cada lado e o arco passa 15 cm acima do último andar (`arcoNoCanteiro`). O aviso de teto usa a altura nova.
- [x] Luz embaixo do andar e na estaca (`fix: 'andar'` e `fix: 'estaca'`), na cena e no cálculo de fio. Embaixo do andar, a luz fica logo abaixo do quadro do tampo, com o afastamento do centro limitado ao canteiro; na estaca, por dentro do canto escolhido, entre a terra e o último andar. O fio desce pela estaca até o chão e segue 2 m até a tomada; não há cabo até o teto. O cone de luz vai até a superfície logo abaixo.
- [x] Aviso quando a luz presa no canteiro aponta para uma peça sem andares.
- **Pronto quando:** o arco no andar 1 de um canteiro com 2 andares aparece por fora das estacas, e uma luz embaixo do andar 2 ilumina o andar 1, com o fio na lista de compras.

### Fase 5 — Furo, pingadeira, travamento e avisos de segurança
- [x] Furo e pingadeira nas partes, na cena e nas compras. Com reforço no meio, o furo sai do centro e fica ao lado da travessa do meio, para não cair em cima dela. As pingadeiras correm na largura, uma de cada lado do furo, e entram como "Madeira 2 × 2 cm" (ou somam na seção das estacas, se for a mesma).
- [x] Travamento (`trava`) nas partes e no plano de corte: duas diagonais de caibro presas por trás das estacas do fundo, da borda do canteiro até o quadro do último andar. Ligado por padrão a partir de 2 andares.
- [x] Avisos 1, 2, 5, 6 e 7, cada um com o caso que dispara e o que não dispara. No aviso 7, conta a peça do andar de baixo que fica embaixo da luz.
- [x] Afastamento padrão da luz embaixo do andar: 1/4 do comprimento (`afastamentoDaLuz`); estacas 5 e 6 para a luz, só com o reforço no meio.
- **Pronto quando:** cada aviso novo tem teste com o caso que dispara e o que não dispara, e o 3D mostra o furo, as pingadeiras e o travamento.

### Fase 6 — Testes de ponta a ponta e fechamento
- [x] Specs Playwright: vaso (adicionar, apoiar, transformar), canteiro com andares (aquário no andar, aviso de capacidade, luz embaixo do andar) e a aba Material com a madeira por seção. Verdes no CI.
- [x] README atualizado com o vaso e os andares.
- [x] Conferência na stack isolada: os avisos, a lista de compras e os planos de corte por seção batem com o esperado. Ela mostrou que o título da aba Material somava as barras das estacas com os caibros; agora as "barras de outras seções" aparecem à parte.
- [ ] Conferência visual do 3D (estacas, tampos, furo, travamento, arco por fora e luzes) no computador e no celular: o Chrome estava sem aceleração de GPU ("Não foi possível carregar o 3D") e a janela não encolheu para o tamanho do celular. Fazer com o Chrome reiniciado; o Felipe confere no próprio celular.
- [x] Correção pedida pelo Felipe depois do fechamento: o cano com chuveiro ou com furos chegava sempre acima do último andar e não dava para molhar a terra embaixo da bancada. Agora o chuveiro tem o campo `nivel` ("Molha": a terra do canteiro ou um andar, padrão a terra). Embaixo de um andar, o cano entra pelo lado na altura do chuveiro, sem atravessar o tampo, e a altura fica limitada ao quadro do andar de cima. No último andar, ou num canteiro sem andares, vale o comportamento do protótipo.
- [ ] Texto do fio extensor na lista de compras ("do teto ou da parede até a tomada") não cita a luz presa no canteiro.
- **Pronto quando:** o CI passa com os E2E novos e o plano está marcado como executado.

## Pendências
- (registrar aqui o que for descoberto durante a execução)
