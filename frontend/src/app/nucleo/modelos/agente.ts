/** Tokens do servidor MCP (contrato de `/api/agentes`). */
export const ESCOPO = { leitura: 1, caderno: 2 } as const;
export const VALIDADE = { minima: 1, maxima: 365, padrao: 90 } as const;

export interface TokenDeAgente {
  id: string;
  nome: string;
  prefixo: string;
  escopo: number;
  criadoEm: string;
  expiraEm: string;
  ultimoUsoEm?: string;
  revogadoEm?: string;
  vale: boolean;
}

/** `texto` é o token completo: vem só na criação. */
export interface TokenCriado { token: TokenDeAgente; texto: string }

export interface ChamadaDeAgente {
  id: number;
  tokenNome: string;
  ferramenta: string;
  projetoId?: string;
  sucesso: boolean;
  mensagem?: string;
  duracaoMs: number;
  criadoEm: string;
}

/** Comando que liga o Claude Code ao Hortiva em qualquer pasta deste computador. */
export const comandoDeInstalacao = (endereco: string, token: string): string =>
  `claude mcp add --scope user --transport http hortiva ${endereco} --header "Authorization: Bearer ${token}"`;
