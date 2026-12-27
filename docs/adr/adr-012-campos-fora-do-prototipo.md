# ADR-012: Peças e campos que o protótipo não conhece

**Data:** 2026-12-27
**Status:** Aceita
**Contexto:** Crescer além do protótipo sem quebrar o contrato do JSON

---

## Contexto

O contrato do projeto é o JSON do protótipo (ADR-005). Desde 18/12/2026, o dono pediu peças que não existem nele: andares, vaso, tanque de cimento, filtros, itens de aquário, paletes, lajotas e plantas. Cada plano registrou a própria exceção. Faltava a regra geral.

## Decisão

- **A garantia é num sentido só:** todo JSON do protótipo abre no Hortiva sem perder nada. O caminho contrário não é garantido quando o projeto usa peça ou campo novo.
- **Mesmo documento:** peça nova é mais um `type` em `objs`, e opção nova é mais um campo na peça. Não há segundo documento nem número de formato.
- **Campo ausente vale o comportamento antigo.** Projeto antigo abre igual, sem migração.
- **Campo desconhecido é preservado** ao abrir, salvar e exportar.
- **O backend não valida tipo nem campo de peça:** confere só a estrutura (`cfg`, `objs`) e os limites.
- **Aviso novo só aparece em projeto com peça nova.** Os gabaritos cobram que os projetos do protótipo continuem com os mesmos números.
- **Preferência de tela não é do projeto:** câmera, aba e animação ficam no navegador de cada aparelho.

## Consequências

### Positivas

- Peça nova não exige migration, rota nem versão da API.
- Um projeto antigo não muda de resultado por causa de uma função nova.

### Negativas

- Um erro de digitação no nome de um campo não é apontado pelo servidor.
- Um projeto com peças novas, aberto no protótipo, pode falhar ou aparecer incompleto.
- A câmera e a aba não acompanham a pessoa de um aparelho para outro.
