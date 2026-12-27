# ADR-009: Login com Keycloak próprio e projetos separados por dono

**Data:** 2026-12-26
**Status:** Aceita, com o endereço do login ampliado pela ADR-011
**Contexto:** Fechar o acesso aos projetos, com o mesmo login usado nos outros repositórios

---

## Contexto

O Hortiva não tinha login: quem alcançasse a API lia e apagava tudo. O meu-portfolio e o meus-cursos já usam Keycloak, com o realm importado no primeiro deploy. O Hortiva roda só no computador do dono, precisa abrir sem internet e tem um repositório público.

## Decisão

- **Keycloak próprio** (`hortiva-keycloak`), na mesma versão dos irmãos, com senhas e realm separados. Os dados dele ficam num banco próprio (`keycloak`) no PostgreSQL do Hortiva, e não em H2 como nos irmãos: assim o backup copia os dois sem parar nada. O banco é criado pelo script de `docker/postgres/init`, na primeira subida do PostgreSQL, como nos irmãos que usam Postgres. Cadastro fechado, senha de pelo menos 10 caracteres e bloqueio temporário depois de 5 erros.
- **Tudo na mesma origem:** o front leva o `/sso` para o Keycloak, como já fazia com o `/api`. Não há CORS, e a configuração é a mesma no desenvolvimento e nos testes.
- **Usuário pelas variáveis do `.env`**, preenchidas pelo próprio Keycloak ao importar o realm. O repositório leva só os nomes das variáveis.
- **ID fixo do usuário**, escrito no realm e na migration. Recriar o Keycloak não deixa projeto sem dono. O ID não é segredo: sozinho, não dá acesso a nada.
- **Rota fechada por padrão.** Só a saúde e o MCP, que tem token próprio (ADR-008), dispensam o login.
- **Filtro por dono no `DbContext`**, em toda consulta de projeto, versão, caderno, lembrete e token. Sem usuário definido, nada aparece. O token de agente vale pelos projetos de quem o criou.
- **O que vale para todos** (e-mail e backup) exige o papel `admin`. O catálogo de preços é comum a quem entra.
- **Sem falar com o Keycloak**, o app abre com a cópia local do último usuário que entrou, em um banco do navegador separado por usuário.

## Consequências

### Positivas

- Uma rota nova já nasce fechada, e uma consulta nova já nasce filtrada. Os testes cobram as duas coisas.
- O caminho para mais de um usuário fica pronto.

### Negativas

- Mais um container, de até 768 MB, e um `.env` obrigatório.
- As variáveis do usuário só valem na primeira subida. Depois, a senha é trocada pela tela.
- A cópia local abre sem senha para quem usa o mesmo navegador. É o preço de abrir sem internet.
