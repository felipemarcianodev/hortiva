import type { APIRequestContext, Page } from '@playwright/test';
import { expect } from './base';
import type { ProjetoJson } from './cena';
import { USUARIO_E2E } from './login';

export interface Vinculo { id: string; versao: number; nome?: string; pendente?: boolean }
export interface ProjetoDoServidor { id: string; nome: string; versao: number; dados: ProjetoJson }

/** Vínculo da cópia local (IndexedDB `hortiva-local-<usuário>`) com o projeto do servidor. Só chamar depois de o app abrir o banco. */
export async function lerVinculo(page: Page): Promise<Vinculo | null> {
  return page.evaluate(nome => new Promise<Vinculo | null>(ok => {
    const pedido = indexedDB.open(nome);
    pedido.onerror = () => ok(null);
    pedido.onsuccess = () => {
      const banco = pedido.result;
      try {
        const leitura = banco.transaction('dados').objectStore('dados').get('vinculo');
        leitura.onsuccess = () => { banco.close(); ok((leitura.result as Vinculo | undefined) ?? null); };
        leitura.onerror = () => { banco.close(); ok(null); };
      } catch { banco.close(); ok(null); }
    };
  }), `hortiva-local-${USUARIO_E2E.id}`);
}

/** Espera o app gravar o vínculo (a gravação no IndexedDB é feita em segundo plano) e o devolve. */
export async function esperarVinculo(page: Page): Promise<Vinculo> {
  let v: Vinculo | null = null;
  await expect.poll(async () => (v = await lerVinculo(page))?.id, { timeout: 15_000 }).toBeTruthy();
  return v!;
}

export async function projetoNoServidor(request: APIRequestContext, id: string): Promise<ProjetoDoServidor> {
  const r = await request.get(`/api/projetos/${id}`);
  expect(r.ok()).toBe(true);
  return (await r.json()) as ProjetoDoServidor;
}

/** Preço de um item do catálogo nas três lojas (null = sem preço). */
export async function precosDoItem(request: APIRequestContext, chave: string): Promise<Array<number | null>> {
  const r = await request.post('/api/precos/consulta', { data: { chaves: [chave] } });
  expect(r.ok()).toBe(true);
  const itens = (await r.json()) as Array<{ chave: string; valores: Array<number | null> }>;
  return itens.find(i => i.chave === chave)?.valores ?? [null, null, null];
}
