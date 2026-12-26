/** Backup no Backblaze (contrato de `/api/configuracoes/backup`). A chave e a senha nunca voltam da API. */
export const ESTADO_DO_BACKUP = { naFila: 1, emAndamento: 2, sucesso: 3, falha: 4 } as const;
export const ORIGEM_DO_BACKUP = { agendado: 1, manual: 2 } as const;

export interface ExecucaoDeBackup {
  id: string;
  origem: number;
  estado: number;
  /** Datas em UTC. */
  criadaEm: string;
  terminadaEm?: string;
  copiaId?: string;
  bytesNovos?: number;
  bytesTotais?: number;
  motivo?: string;
}

export interface Backup {
  configurado: boolean;
  ligado: boolean;
  /** Hora de Brasília, como "20:00". */
  horario: string;
  endereco?: string;
  bucket?: string;
  chaveId?: string;
  temChave: boolean;
  temSenha: boolean;
  ultimaCopiaEm?: string;
  proximaEm?: string;
  atrasado: boolean;
  emAndamento: boolean;
  execucoes: ExecucaoDeBackup[];
}

export interface SalvarBackup {
  ligado: boolean; horario: string; endereco: string; bucket: string; chaveId: string; chave: string; senha: string; senhaGuardada: boolean;
}

/** Tamanho em KB ou MB, com vírgula. */
export function tamanho(bytes: number | undefined): string {
  if (bytes === undefined || bytes === null) return '';
  const mega = bytes / 1048576;
  return mega >= 1 ? `${mega.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.ceil(bytes / 1024)} KB`;
}
