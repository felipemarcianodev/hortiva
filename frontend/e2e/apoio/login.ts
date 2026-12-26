import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { request as novoPedido, type APIRequestContext } from '@playwright/test';

/** Usuário que só existe na stack isolada (docker/docker-compose.e2e.yml). O ID é o fixo do realm. */
export const USUARIO_E2E = { id: 'b6a1f0c2-7d3e-4c58-9a41-2f8e5d7c1a90', nome: 'e2e', senha: 'senha-dos-testes' };

/** Sessão do Keycloak gravada pelo projeto `login` e usada por todos os testes. */
export const ARQUIVO_DA_SESSAO = resolve(__dirname, '../results/sessao.json');

/**
 * Contexto de pedidos já com o token da API, para o teste consultar o servidor por fora do navegador. Usa o mesmo login do app
 * (código de autorização com PKCE), aproveitando a sessão gravada: o Keycloak não aceita a senha direto.
 */
export async function pedidosComToken(baseURL: string): Promise<APIRequestContext> {
  const sessao = await novoPedido.newContext({ baseURL, storageState: ARQUIVO_DA_SESSAO });
  const verificador = randomBytes(32).toString('hex'), volta = `${baseURL}/`;
  const oidc = '/sso/realms/hortiva/protocol/openid-connect';
  const ida = await sessao.get(`${oidc}/auth`, {
    maxRedirects: 0,
    params: {
      client_id: 'hortiva-web', response_type: 'code', scope: 'openid', prompt: 'none', redirect_uri: volta,
      code_challenge: createHash('sha256').update(verificador).digest('base64url'), code_challenge_method: 'S256',
    },
  });
  const codigo = new URL(ida.headers()['location'] ?? volta).searchParams.get('code');
  if (!codigo) throw new Error(`O Keycloak não devolveu o código de login (${ida.status()}).`);
  const resposta = await sessao.post(`${oidc}/token`, {
    form: { grant_type: 'authorization_code', client_id: 'hortiva-web', code: codigo, redirect_uri: volta, code_verifier: verificador },
  });
  const { access_token } = await resposta.json() as { access_token: string };
  await sessao.dispose();
  return novoPedido.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${access_token}` } });
}
