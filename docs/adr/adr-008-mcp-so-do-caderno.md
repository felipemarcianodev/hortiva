# ADR-008: Servidor MCP com token próprio e acesso só ao caderno

**Data:** 2026-12-26
**Status:** Aceita
**Contexto:** Deixar o Claude registrar no Hortiva durante as conversas

---

## Contexto

O meu-portfolio já tem um servidor MCP em produção: JSON-RPC 2.0 por HTTP, token próprio guardado só como hash, escopos, validade, limites e auditoria. O Hortiva roda no computador do dono, onde o Claude Code alcança a API. O chat do Claude só alcança endereço público com HTTPS, mas aceita o mesmo tipo de token.

## Decisão

- Seguir o padrão do meu-portfolio, com **token próprio do Hortiva**, fora do Keycloak.
- Dois escopos: `leitura` e `caderno`. Sem escolha, o token só lê.
- As ferramentas alcançam **só o caderno**. Nenhuma exclui, desfaz, mexe na montagem, no catálogo, em usuários ou em configuração.
- Cada gravação leva a origem e entra na auditoria, sem o texto gravado. Desfazer é uma ação da tela.
- A API confere `Host` e `Origin` na rota do MCP.

## Consequências

### Positivas

- Um token vazado não apaga projetos nem altera a montagem.
- O mesmo servidor serve ao Claude Code hoje e ao chat do Claude, se um dia houver publicação.

### Negativas

- Rodando só no computador, o chat do Claude e o celular não gravam no caderno.
- O protocolo é escrito à mão e precisa acompanhar as versões do MCP.
