# Segurança

## Como relatar uma falha

Não abra issue pública para falha de segurança. Use o relato privado do GitHub: aba **Security**, botão **Report a vulnerability** neste repositório.

Inclua o commit ou a versão (arquivo `VERSION`), o passo a passo para reproduzir e o impacto que você enxerga. A resposta inicial vem em até 7 dias.

## Para que o Hortiva foi feito

O Hortiva roda na sua máquina, pelo Docker Compose, e **não foi feito para ficar exposto na internet**: a API sobe em modo de desenvolvimento, e só há HTTPS no acesso pelo Wi-Fi de casa. O login separa quem usa o app, mas não protege de quem já tem acesso à máquina ou ao Docker.

## O que o Hortiva promete

- **Login:** toda rota da API exige um token válido do Keycloak do Hortiva, exceto a saúde e o MCP, que tem o próprio. O cadastro é fechado, e há bloqueio temporário depois de 5 senhas erradas. O token fica só na memória da página.
- **Cada um com os seus projetos:** o filtro por dono fica no acesso ao banco e vale para projetos, versões, caderno, lembretes, tokens e preferências. O catálogo de preços é comum a quem entra. O e-mail dos lembretes exige o papel de administrador, e um só endereço recebe os lembretes de todos: se um dia houver outra pessoa, isso precisa mudar antes.
- **Senhas fora do Git:** o realm versionado só tem os nomes das variáveis. Os valores ficam no `.env`, ignorado pelo Git e legível só pelo seu usuário quando criado pelo `docker/preparar-env.sh`. O ID do usuário é fixo e público, e não dá acesso a nada sozinho.
- **Portas internas só na sua máquina:** o `docker-compose.yml` publica o banco (5433), a API (5140), o Keycloak (8290) e o front (4210) apenas em `127.0.0.1`; outro aparelho da rede não alcança essas portas. A pilha dos testes de ponta a ponta (`docker/docker-compose.e2e.yml`) segue a mesma regra.
- **Wi-Fi de casa, ligado por padrão:** o `docker/preparar-env.sh` liga o acesso ao criar o `.env`, e `bash docker/wifi.sh desligar` fecha. O acesso abre na rede em que o computador está quando o script roda: rode-o em casa e desligue antes de usar outra rede. São duas portas no endereço do computador na rede: a 4211, com HTTPS, para o app, e a 4212, sem HTTPS, que só entrega o certificado. Por ali passam o app, a API e o login; a administração do Keycloak e o MCP respondem 404. A chave da autoridade do certificado é descartada na criação, e a do site fica na pasta `docker/wifi/certificados`, fora do Git. O certificado é baixado sem HTTPS: confira no aparelho a impressão digital que o script mostra.
- **Só com o nome certo:** a API recusa pedido com `Host` diferente de `localhost`, do IP local e do nome interno do Docker, para um site aberto no navegador não alcançá-la com um domínio que aponte para esta máquina.
- **Acesso do Claude (MCP):** o servidor MCP exige um token próprio, com validade, revogação e permissão só de leitura por padrão. O banco guarda apenas o hash. As ferramentas alcançam só o caderno: nenhuma exclui, desfaz, mexe na montagem, no catálogo ou nas configurações. Há limite de chamadas, auditoria sem o texto gravado e recusa de origem desconhecida. Os detalhes estão em `docs/servidor-mcp.md`.
- **Caderno:** o texto é exibido como texto, nunca como HTML, e o link só aceita `http` e `https`.
- **E-mail dos lembretes:** a senha do SMTP fica cifrada no banco, com as chaves num volume separado (`hortiva-chaves`), e nunca volta pela API nem vai para o log. Trocar o servidor, a porta ou o usuário exige digitá-la de novo, e com usuário e senha a conexão segura é obrigatória. As chaves não têm outra proteção além do acesso ao volume: quem tem o banco e o volume lê a senha.
- **Backup:** a cópia sai cifrada do computador, com uma senha que só o dono tem, e vai só para um endereço do Backblaze. A chave e a senha ficam cifradas no banco, como a do e-mail, e nunca voltam pela API nem vão para o log. A API recusa chave que apague ou que valha para outro bucket. A cópia leva o login e as chaves de cifra: quem tem a senha das cópias e acesso ao bucket lê tudo. Restaurar não é feito pela API, e o script recusa banco com dados.
- **Senha do banco:** o padrão `hortiva` serve só para a máquina local. Para trocar, defina `POSTGRES_PASSWORD` antes de subir o compose; ela vale para o banco e para a string de conexão da API.
- **Tamanho do pedido:** a API recusa corpo acima de 5 MiB, com o erro `corpo-muito-grande` (413), tanto pelo limite do Kestrel quanto pelo filtro das rotas de projeto e de preços.
- **Projeto importado:** o JSON do projeto é conferido antes de ser gravado: precisa ser um objeto, com `objs` como lista e `cfg` como objeto; fora disso, o erro é `contrato-invalido` (422). O backend guarda o JSON como dado (JSONB) e não executa nada do que vem nele. Os cálculos do simulador rodam no navegador, em TypeScript, e só leem o projeto.
- **Catálogo de preços:** a consulta aceita até 5.000 chaves; chave, nome do item, unidade e nome de loja têm tamanho máximo; o preço precisa ser um número maior que zero. Fora disso, o erro é `validacao` (400).
- **Concorrência:** salvar um projeto exige a versão que a tela tem; se outra aba ou aparelho salvou antes, a API responde `conflito-de-versao` (409) e nada é sobrescrito sem você escolher.
- **Erros:** os erros previstos (validação, não encontrado, conflito, contrato e tamanho) respondem no formato `{ codigo, mensagem }`, sem detalhe do banco. Um erro inesperado responde só uma mensagem genérica; o detalhe fica no log da API.
- **Sem internet (PWA):** o service worker guarda só os arquivos do app; as respostas de `/api` nunca entram no cache dele. O projeto aberto e os preços digitados sem rede ficam no IndexedDB do próprio navegador, num banco para cada usuário, e só vão para a API desta máquina. Sem falar com o login, o app abre com a cópia do último usuário que entrou, sem pedir senha: quem usa o mesmo navegador consegue vê-la. Depois de sair, ou quando o login avisa que a sessão terminou, ela só volta a abrir com a senha, mas continua no navegador.
- **Recursos de fora:** o único recurso que o app busca na internet é a fonte Archivo, no Google Fonts. Nenhum dado do projeto vai junto.
- **Repositório:** é público. Os projetos reais usados no desenvolvimento ficam fora dele (pastas no `.gitignore`), e um hook recusa o commit com projeto real, cópia do banco, chave, segredo ou dado pessoal conhecido (`docs/governanca-ia.md`). O GitHub confere chaves e senhas em cada push e bloqueia o push que traz uma delas. As actions do pipeline ficam fixadas por SHA, o checkout não guarda o token no disco, o pipeline só tem permissão de leitura e o Dependabot propõe as atualizações uma vez por semana.

Uma falha em qualquer um desses pontos é um relato bem-vindo.
