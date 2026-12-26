# ADR-011: Acesso pelo Wi-Fi de casa, com HTTPS próprio

**Data:** 2026-12-26
**Status:** Aceita
**Contexto:** Usar o Hortiva no tablet e no celular sem publicar nada na internet

---

## Contexto

O Hortiva só atendia no próprio computador. O dono quer abrir o app em outros aparelhos da casa, sem ngrok nem servidor. Fora do `localhost`, o navegador só libera o login (PKCE) e o uso sem internet em páginas com HTTPS, e não existe certificado público para um endereço como `192.168.0.10`.

## Decisão

- **Uma porta de entrada só**, um Caddy com o build de produção do front, que leva o `/api` e o `/sso` para os containers. Banco, API e Keycloak continuam sem porta na rede.
- **Ligado por padrão** (decisão do dono em 26/12/2026; antes vinha desligado). O `docker/preparar-env.sh` liga o acesso ao criar o `.env`, e o `docker/wifi.sh` serve para desligar e ligar de novo. As portas abrem apenas no endereço que o computador tem na rede quando o script roda, e uma VPN é recusada. O script não sabe se a rede é a de casa: rode-o em casa. Em outra rede, com outro endereço, o container não sobe. Se a outra rede der o mesmo endereço, ele sobe: fora de casa, é preciso desligar.
- **Certificado próprio**, criado no computador. A chave da autoridade é descartada logo depois de assinar o único certificado do Hortiva: o que se instala no aparelho não serve para se passar por outro site.
- **Endereço do login dinâmico:** o Keycloak monta o endereço pelos cabeçalhos de quem repassa o pedido e só devolve o usuário para esse mesmo endereço. A API aceita dois emissores, o do computador e o do Wi-Fi.
- **Pelo Wi-Fi, só o necessário:** o app, a API e o login do realm `hortiva`. A administração e a página de conta do Keycloak, o realm `master` e o MCP respondem 404.

## Consequências

### Positivas

- O computador e os aparelhos usam o mesmo login, os mesmos projetos e o controle de versão que já existia.
- Um teste automatizado entra pelo endereço da rede com o Caddyfile, o certificado e o Keycloak de verdade.

### Negativas

- O certificado precisa ser instalado uma vez em cada aparelho, e de novo quando o endereço muda ou depois de uns dois anos.
- Quem está no Wi-Fi alcança a tela de login. A defesa é a senha, com bloqueio depois de 5 erros, que também pode ser provocado de propósito.
- O certificado é baixado sem HTTPS. A defesa é conferir a impressão digital que o script mostra.
- O aparelho recebe o build de produção: depois de atualizar o código, é preciso reconstruir a imagem.
