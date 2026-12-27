---
name: nova-peca
description: Roteiro para acrescentar ou mudar peça, campo, kit, cálculo ou aviso no simulador do Hortiva, do domínio à cena, sem quebrar o contrato do JSON nem os gabaritos. Use quando o usuário pedir um objeto novo ("coloca X no desenho"), um campo novo numa peça, uma conta ou um aviso novo.
---

# Peça, campo ou cálculo novo no simulador

O backend não muda: ele não valida tipo de peça nem campo extra.

## Antes de escrever

- **Existe no protótipo?** Se existir, reproduza a regra (`docs/referencia/simulador.html`). Se não, é decisão do dono: registre no
  plano da área que o JSON com ela não abre direito no protótipo.
- **Dá para usar uma peça que já existe?** Um campo novo sai mais barato que um tipo novo.
- **O número tem fonte?** Peso, carga, vazão e dose passam pelo agente `conferente-pratico`. Sem ensaio, o app diz "estimativa".

## Onde mexer, na ordem

| Passo | Arquivo em `frontend/src/dominio` | O que entra |
|---|---|---|
| 1 | `tipos.ts`, `constantes.ts` | tipo; `TYPES` (nome e padrões), `PLACE`, `ALLOW` (onde fica e o que recebe), `FIELDS` (campos da tela) |
| 2 | `geometria.ts`, `posicionamento.ts` | caixa da peça, apoio, empilhamento, peça de dentro da água |
| 3 | `partes.ts`, `calculos.ts`, `carga.ts` | partes com medida, peso, litros, carga |
| 4 | `compras.ts`, `cotacao.ts` | itens da lista e chave da cotação |
| 5 | `avisos.ts` | aviso ligado à peça, com o que fazer |
| 6 | `montagem.ts`, `montagem-pecas.ts` | passo a passo: toda peça tem o seu |
| 7 | `edicao.ts` | mudança pelo menu e pelo editor; passa pelo `registrar` da store, para o desfazer funcionar |

Depois, em `app/paginas/simulador`: `cena/descricao*.ts` (o desenho), `cena/arraste.ts` (se arrasta diferente),
`painel/painel.ts` (botão no grupo certo) e `painel/editor-peca` (controle próprio).

## Armadilhas já pagas

- **Ciclo de importação:** catálogo de dados vai num arquivo só dele (`plantas-da-horta.ts`), sem importar nada do domínio.
- **Comparar objeto por referência:** função que normaliza uma lista devolve objetos novos a cada chamada. Agrupar por eles
  separou cada pedaço numa tábua própria. Chame uma vez só e passe a lista adiante, ou agrupe por chave.
- **Testar uma peça só:** conta que vale para várias peças é testada em cada uma (canteiro, bancada, tanque). O erro da tábua
  passou porque o teste do total usava só o tanque.
- **Avisos novos** não podem aparecer nos projetos do protótipo: os gabaritos cobram.
- **Toque:** peça nova na frente, atrás ou dentro de outra muda quem recebe o toque. Confira tocar, arrastar e segurar.
- **Texto do campo:** números com unidade e exemplo real. O dono lê no celular.

## Pronto quando

1. Vitest em cada função nova, com os extremos (vazio, zero, maior que o cômodo), e cobertura no piso.
2. Gabaritos sem divergência, sem editar nenhum à mão.
3. Um E2E por fluxo novo, com `npx tsc -p e2e/tsconfig.json --noEmit` limpo. O `tsc` **não confere seletor**: copie-o do
   HTML (`[data-t="caixa"]`) e valide com a skill `conferir-na-tela`.
4. Tela conferida no celular e no computador, com foto.
5. Seção no plano da área: pedido, o que foi feito, campos novos e estimativas. README, se for algo que a pessoa nota.
6. Agente `revisor-do-simulador` no diff, quando mexer em cálculo ou em toque.
