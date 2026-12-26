import { HttpErrorResponse } from '@angular/common/http';

/** Códigos de erro do contrato, mais os dois que só existem no cliente. */
export type CodigoDeErro =
  | 'validacao' | 'nao-encontrado' | 'conflito-de-versao' | 'contrato-invalido' | 'operacao-recusada'
  | 'corpo-muito-grande' | 'nao-autenticado' | 'sem-permissao' | 'sem-conexao' | 'erro-do-servidor';

/** Erro da API já convertido: `codigo` e `mensagem` em português e, no conflito, a `versaoAtual` do servidor. */
export class ErroDaApi extends Error {
  constructor(readonly codigo: CodigoDeErro, mensagem: string, readonly versaoAtual?: number, readonly status = 0) {
    super(mensagem);
    this.name = 'ErroDaApi';
  }

  get mensagem(): string { return this.message; }

  /** Falha de rede, do servidor ou da sessão: vale tentar de novo mais tarde. */
  get transitorio(): boolean { return this.codigo === 'sem-conexao' || this.codigo === 'erro-do-servidor' || this.codigo === 'nao-autenticado'; }
}

const CODIGOS_DO_CONTRATO = ['validacao', 'nao-encontrado', 'conflito-de-versao', 'contrato-invalido', 'operacao-recusada', 'corpo-muito-grande', 'nao-autenticado', 'sem-permissao'];

export function converterErro(e: unknown): ErroDaApi {
  if (e instanceof ErroDaApi) return e;
  if (!(e instanceof HttpErrorResponse)) return new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.');
  if (e.status === 0) return new ErroDaApi('sem-conexao', 'Sem conexão com o servidor.');
  const corpo = e.error as { codigo?: string; mensagem?: string; versaoAtual?: number } | null;
  if (corpo && typeof corpo === 'object' && corpo.codigo && CODIGOS_DO_CONTRATO.includes(corpo.codigo)) {
    return new ErroDaApi(corpo.codigo as CodigoDeErro, corpo.mensagem ?? 'Não foi possível concluir a operação.', corpo.versaoAtual, e.status);
  }
  if (e.status === 413) return new ErroDaApi('corpo-muito-grande', 'O projeto é grande demais para o servidor (limite de 5 MB).', undefined, 413);
  return new ErroDaApi('erro-do-servidor', 'O servidor não conseguiu responder agora.', undefined, e.status);
}
