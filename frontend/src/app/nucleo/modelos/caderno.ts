/** Caderno do projeto (contrato de `/api/projetos/{id}/caderno`). Os números são os enums da API. */
export const SITUACOES = [
  { valor: 1, rotulo: 'Ideia' },
  { valor: 2, rotulo: 'Ativo' },
  { valor: 3, rotulo: 'Parado' },
  { valor: 4, rotulo: 'Concluído' },
] as const;

export const SITUACAO_IDEIA = 1;
export const SITUACAO_ATIVO = 2;
export const SITUACAO_CONCLUIDO = 4;

export const TIPO = { anotacao: 1, decisao: 2, link: 3, situacao: 4, passo: 5 } as const;
export const ORIGEM_MCP = 2;

export interface ProximoPasso { texto: string; data?: string | null }

export interface RegistroDoCaderno {
  id: string;
  tipo: number;
  texto?: string;
  motivo?: string;
  url?: string;
  situacaoAnterior?: number;
  situacaoNova?: number;
  passoAnterior?: ProximoPasso;
  passoNovo?: ProximoPasso;
  origem: number;
  origemNome?: string;
  criadoEm: string;
  desfeitoEm?: string;
}

export interface CadernoDoProjeto {
  projetoId: string;
  nome: string;
  situacao: number;
  proximoPasso?: ProximoPasso;
  /** Do mais novo para o mais antigo, inclusive os desfeitos. */
  registros: RegistroDoCaderno[];
}

export interface NovoRegistro { tipo: number; texto?: string; motivo?: string; url?: string }

export const rotuloDaSituacao = (valor: number | undefined): string => SITUACOES.find(s => s.valor === valor)?.rotulo ?? 'Ativo';

/** "2027-01-10" vira "10/01/2027", sem passar por fuso horário. */
export const dataCurta = (iso: string | null | undefined): string => (iso ? iso.split('-').reverse().join('/') : '');

/** Dia de hoje no aparelho, no formato AAAA-MM-DD. */
export function hojeIso(agora = new Date()): string {
  const d2 = (n: number) => String(n).padStart(2, '0');
  return `${agora.getFullYear()}-${d2(agora.getMonth() + 1)}-${d2(agora.getDate())}`;
}

/** Próximo passo com data que já passou, num projeto que ainda não terminou. */
export const estaAtrasado = (passo: ProximoPasso | null | undefined, situacao: number | undefined, hoje = hojeIso()): boolean =>
  !!passo?.data && passo.data < hoje && situacao !== SITUACAO_CONCLUIDO;
