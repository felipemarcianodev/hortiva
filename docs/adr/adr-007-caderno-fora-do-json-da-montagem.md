# ADR-007: Caderno do projeto fora do JSON da montagem

**Data:** 2026-12-26
**Status:** Aceita
**Contexto:** Guardar ideias e projetos vivos além da montagem 3D

---

## Contexto

O Hortiva passa a guardar, para cada projeto, a situação, o próximo passo, as anotações, as decisões e os links. O documento da montagem (ADR-005) segue o contrato do protótipo e ganha uma versão a cada salvamento. O caderno também será escrito pelo Claude (ADR-008), às vezes com a montagem aberta numa aba.

## Decisão

- O caderno fica em **tabelas próprias**, ligadas ao projeto, e o JSON da montagem não muda.
- Gravar no caderno **não avança a versão** da montagem, e restaurar uma versão não mexe no caderno.
- Um projeto pode existir **sem peças**: nasce com um documento vazio e válido no contrato atual.
- **Desfazer não apaga:** o registro fica marcado como desfeito, com a data.

## Consequências

### Positivas

- O JSON exportado continua abrindo no protótipo.
- Uma anotação feita pelo Claude não causa conflito de versão na montagem aberta.
- O histórico mostra o que foi gravado, por quem e o que foi desfeito.

### Negativas

- Exportar o JSON não leva o caderno.
- O caderno precisa de cópia local própria para aparecer sem internet.
