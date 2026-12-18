/** Uma das três lojas do catálogo global (a ordem vai de 1 a 3). */
export interface Loja { id: string; nome: string; ordem: number }

/** Preços de um item nas três lojas: o índice é a ordem da loja menos 1 (null = sem preço). */
export interface PrecoDoItem { chave: string; valores: Array<number | null> }

/** Corpo de `PUT /api/precos`: o item (para criar ou atualizar o catálogo), a loja e o valor (null apaga). */
export interface GravarPreco { chave: string; nome: string; unidade: string; lojaId: string; valor: number | null }

export interface ResultadoDaImportacaoDePrecos { precosCriados: number; lojasRenomeadas: number }
