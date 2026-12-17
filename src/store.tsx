import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Config, Dados } from './types'

const CHAVE = 'rota-escolar-v1'

export const MENSAGENS_PADRAO: Config['mensagens'] = {
  chegando: 'Bom dia, {responsavel}! Aqui é a {motorista} 🚐 Estou chegando para buscar {crianca}, uns 5 minutinhos.',
  cheguei: 'Cheguei! Estou aqui na frente esperando {crianca} 🚐',
  naEscola: '{crianca} já está na escola ✅',
  saindoEscola: 'Peguei {crianca} na escola, já estamos a caminho de casa 🚐',
  chegandoCasa: 'Estou chegando com {crianca}, uns 5 minutinhos 🏠',
  entregue: '{crianca} foi entregue em casa ✅',
  naoVai: 'Oi, {responsavel}! {crianca} não vai hoje, certo? Só confirmando 😊',
  cobranca:
    'Oi, {responsavel}! Tudo bem? Passando para lembrar da mensalidade do transporte de {crianca} referente a {mes}: {valor}, com vencimento dia {vencimento}.{pix}\nObrigada! 😊',
}

function vazio(): Dados {
  return {
    versao: 1,
    escolas: [],
    criancas: [],
    pagamentos: [],
    config: { motorista: '', pix: '', mensagens: { ...MENSAGENS_PADRAO } },
    ordens: {},
    ausencias: {},
    feitos: {},
  }
}

/** Garante que dados importados/antigos tenham todos os campos. */
export function normalizar(bruto: unknown): Dados {
  const base = vazio()
  if (!bruto || typeof bruto !== 'object') return base
  const d = bruto as Partial<Dados>
  return {
    ...base,
    ...d,
    versao: 1,
    escolas: Array.isArray(d.escolas) ? d.escolas : [],
    criancas: Array.isArray(d.criancas) ? d.criancas : [],
    pagamentos: Array.isArray(d.pagamentos) ? d.pagamentos : [],
    config: {
      ...base.config,
      ...(d.config ?? {}),
      mensagens: { ...MENSAGENS_PADRAO, ...(d.config?.mensagens ?? {}) },
    },
    ordens: d.ordens ?? {},
    ausencias: d.ausencias ?? {},
    feitos: d.feitos ?? {},
  }
}

function carregar(): Dados {
  try {
    const txt = localStorage.getItem(CHAVE)
    return txt ? normalizar(JSON.parse(txt)) : vazio()
  } catch {
    return vazio()
  }
}

/** Remove ausências/concluídas com mais de 30 dias para não crescer sem fim. */
function limpar(d: Dados): Dados {
  const limite = new Date()
  limite.setDate(limite.getDate() - 30)
  const corte = limite.toISOString().slice(0, 10)
  const filtra = (r: Record<string, string[]>) =>
    Object.fromEntries(Object.entries(r).filter(([k]) => k.slice(0, 10) >= corte))
  return { ...d, ausencias: filtra(d.ausencias), feitos: filtra(d.feitos) }
}

interface Ctx {
  dados: Dados
  atualizar: (fn: (d: Dados) => Dados) => void
  substituir: (d: Dados) => void
}

const DadosCtx = createContext<Ctx | null>(null)

export function DadosProvider({ children }: { children: ReactNode }) {
  const [dados, setDados] = useState<Dados>(() => limpar(carregar()))

  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(dados))
  }, [dados])

  useEffect(() => {
    // pede ao navegador para não apagar os dados sozinho
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  const atualizar = useCallback((fn: (d: Dados) => Dados) => setDados((d) => fn(d)), [])
  const substituir = useCallback((d: Dados) => setDados(normalizar(d)), [])

  return <DadosCtx.Provider value={{ dados, atualizar, substituir }}>{children}</DadosCtx.Provider>
}

export function useDados() {
  const ctx = useContext(DadosCtx)
  if (!ctx) throw new Error('useDados fora do DadosProvider')
  return ctx
}
