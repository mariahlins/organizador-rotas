export type Turno = 'manha' | 'tarde'
export type Sentido = 'ida' | 'volta'

export interface Local {
  endereco: string
  lat?: number
  lng?: number
}

export interface Escola extends Local {
  id: string
  nome: string
}

export interface Crianca extends Local {
  id: string
  nome: string
  responsavel: string
  telefone: string
  escolaId: string
  turno: Turno
  mensalidade: number
  vencimento: number // dia do mês
  obs: string
  ativo: boolean
}

export interface Pagamento {
  criancaId: string
  mes: string // YYYY-MM
  valor: number
  pagoEm: string // YYYY-MM-DD
}

export type MsgChave =
  | 'chegando'
  | 'cheguei'
  | 'naEscola'
  | 'saindoEscola'
  | 'chegandoCasa'
  | 'entregue'
  | 'naoVai'
  | 'cobranca'

export interface Config {
  motorista: string
  pix: string
  mensagens: Record<MsgChave, string>
}

export interface Dados {
  versao: 1
  escolas: Escola[]
  criancas: Crianca[]
  pagamentos: Pagamento[]
  config: Config
  /** ordem das crianças por viagem: chave `${turno}-${sentido}` */
  ordens: Record<string, string[]>
  /** ausentes por data: chave `YYYY-MM-DD` → ids */
  ausencias: Record<string, string[]>
  /** concluídas por viagem do dia: chave `YYYY-MM-DD-${turno}-${sentido}` → ids */
  feitos: Record<string, string[]>
}

export const TURNO_NOME: Record<Turno, string> = { manha: 'Manhã', tarde: 'Tarde' }
