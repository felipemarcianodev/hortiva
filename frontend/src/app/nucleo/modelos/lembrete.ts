/** Lembretes por e-mail (contrato de `/api/projetos/{id}/lembretes`) e o servidor que os envia. */
export const ESTADO_DO_LEMBRETE = { agendado: 1, enviado: 2, falhou: 3, cancelado: 4, enviando: 5 } as const;

export interface Lembrete {
  id: string;
  texto: string;
  doPasso: boolean;
  /** Data e hora marcadas, em UTC. */
  quando: string;
  estado: number;
  tentativas: number;
  proximaTentativaEm?: string;
  enviadoEm?: string;
  erro?: string;
}

export interface LembretesDoProjeto { emailConfigurado: boolean; lembretes: Lembrete[] }

/** `quando` é a hora de Brasília, sem fuso ("2027-01-10T08:00"), como o campo de data e hora devolve. */
export interface NovoLembrete { texto?: string; doPasso: boolean; quando: string }

export interface ConfiguracaoDeEmail {
  configurado: boolean;
  servidor?: string;
  porta?: number;
  conexaoSegura: boolean;
  usuario?: string;
  temSenha: boolean;
  remetente?: string;
  nomeDoRemetente?: string;
  destinatario?: string;
}

export interface SalvarEmail {
  servidor: string; porta: number; conexaoSegura: boolean; usuario: string; senha: string;
  remetente: string; nomeDoRemetente: string; destinatario: string;
}

const HORA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

/** Data e hora de Brasília, qualquer que seja o fuso do aparelho. */
export function horaDeBrasilia(iso: string | undefined): string {
  const d = new Date(iso ?? '');
  return isNaN(+d) ? '' : HORA.format(d);
}
