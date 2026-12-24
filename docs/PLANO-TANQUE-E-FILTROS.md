# Plano: tanque de cimento, sementeiras como filtro e água em movimento

> Pedido do Felipe em 24/12/2026, aprovado no mesmo dia para execução até a última fase. Funcionalidade nova, que **não existe no protótipo**: cada diferença em relação ao `docs/referencia/simulador.html` está registrada aqui como decisão do dono.
> Execução fase a fase com a skill `executar-plano-faseado`. Portões em cada fase: `npm run build`, `ng test` com o piso de 90% em `src/dominio`, gabaritos sem divergência e `tsc` dos E2E limpo. O backend não muda, porque não valida os tipos de peça.

## Objetivo

1. **Tanque de cimento** para peixes, moldado num canteiro ou em tábuas novas, com litros, peso e lista de materiais.
2. **Sementeiras como filtro**, empilhadas (vertical) ou lado a lado (horizontal), com lã, argila expandida ou pedras.
3. **Circuito da água** calculado a partir das bombas, dos canos e das pilhas.
4. **Animação** dos peixes e da água, guiada pelo circuito.

## Diferenças em relação ao protótipo (aceitas)

- O protótipo não tem tanque, sementeira, circuito nem animação.
- **JSON com tanque ou sementeira não abre direito no protótipo.** O caminho contrário continua valendo: todo JSON do protótipo abre no Hortiva sem perder nada.
- Os avisos novos só aparecem em projetos com as peças novas; os projetos do protótipo mantêm os mesmos avisos, conferidos pelos gabaritos.

## Fases

### Fase 0: registro

- [x] Este plano e a nota em `docs/PLANO-HORTIVA.md`.

### Fase 1: tanque de cimento

- [ ] Peça `tanque`: medidas externas, espessura, folga no topo, massa comum ou leve, ferrocimento ou contramolde.
- [ ] Litros até a borda e litros úteis, peso vazio e cheio, carga sobre a bancada e os rodízios.
- [ ] Compras: cimento, areia, agregado leve, tela, impermeabilizante atóxico, lona e tábuas do molde.
- [ ] Molde: usar o vão interno de um canteiro, sem cobrar tábuas novas.
- [ ] Avisos: parede fina, peso acima do suportado, água rasa, cura e pH.
- [ ] Recebe bomba, luz e canos, e serve como tanque dos peixes no botão de recirculação.

**Pronto quando:** o tanque de 138 × 48 × 30 cm mostra uns 150 L até a borda e 122 L úteis, e os materiais entram na lista de compras.

### Fase 2: sementeiras como filtro

- [ ] Peça `sementeira`: medidas, recheio (vazia, lã, argila expandida ou pedras) e altura do recheio.
- [ ] Empilhada ou lado a lado, ligada por cano.
- [ ] Botões que montam o filtro completo, com um reservatório de água livre no fim.
- [ ] Água retida, peso molhado, capacidade de vazão e itens de compra.
- [ ] Avisos: bandeja sem saída, bomba em bandeja com recheio e bancada sobrecarregada.

**Pronto quando:** os dois arranjos são montados com um toque e não geram avisos no projeto vazio.

### Fase 3: circuito da água

- [ ] Função pura em `src/dominio` que devolve os trechos com água, o sentido e a vazão.
- [ ] Trecho parado com o motivo: sem bomba, bomba fraca, sem água ou circuito aberto.
- [ ] Aviso de vazão acima da capacidade do filtro.

**Pronto quando:** o circuito do exemplo, o da recirculação e os dois arranjos de filtro correm, e tirar a bomba para a água.

### Fase 4: animação

- [ ] Peixes no aquário e no tanque, água nos canos, caindo no recipiente e pingando entre as bandejas.
- [ ] Botão "Animar", desligado por padrão, sem redesenho contínuo enquanto estiver desligado ou com a aba oculta.

**Pronto quando:** a animação é conferida no Chrome com os dois arranjos.
