import { useEffect, useState, type ReactNode } from 'react'
import type { Local } from './types'
import { lerCoords, linkVer, posicaoAtual, temCoords } from './utils'

export function Sheet({ titulo, aberto, fechar, children }: { titulo: string; aberto: boolean; fechar: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aberto, fechar])
  if (!aberto) return null
  return (
    <div className="sheet-fundo" onClick={fechar}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-topo">
          <h2>{titulo}</h2>
          <button className="btn-icone" onClick={fechar} aria-label="Fechar">✕</button>
        </div>
        <div className="sheet-corpo">{children}</div>
      </div>
    </div>
  )
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="vazio">{children}</div>
}

/** Campo de endereço + localização exata (GPS, link do Maps ou coordenadas). */
export function LocalCampo({ valor, mudar, rotulo = 'Endereço' }: { valor: Local; mudar: (l: Local) => void; rotulo?: string }) {
  const [colar, setColar] = useState('')
  const [msg, setMsg] = useState('')
  const [buscando, setBuscando] = useState(false)

  async function usarGps() {
    setBuscando(true)
    setMsg('')
    try {
      const p = await posicaoAtual()
      mudar({ ...valor, ...p })
      setMsg('Localização salva ✓')
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBuscando(false)
    }
  }

  function aplicarColado(txt: string) {
    setColar(txt)
    if (!txt.trim()) return setMsg('')
    const c = lerCoords(txt)
    if (c) {
      mudar({ ...valor, ...c })
      setColar('')
      setMsg('Localização salva ✓')
    } else if (/goo\.gl|maps\.app/.test(txt)) {
      setMsg('Link curto não dá para ler. No Maps, segure o dedo no local e copie os números que aparecem (ex.: -9.6498, -35.7089).')
    } else {
      setMsg('Não reconheci. Cole os números (ex.: -9.6498, -35.7089) ou um link completo do Maps.')
    }
  }

  return (
    <div className="local-campo">
      <label>
        {rotulo}
        <input value={valor.endereco} onChange={(e) => mudar({ ...valor, endereco: e.target.value })} placeholder="Rua, número, bairro, cidade" />
      </label>
      <div className="local-pino">
        {temCoords(valor) ? (
          <>
            <span className="tag ok">📍 Localização exata salva</span>
            <a className="link" href={linkVer(valor)} target="_blank" rel="noreferrer">conferir no mapa</a>
            <button type="button" className="link" onClick={() => mudar({ endereco: valor.endereco })}>remover</button>
          </>
        ) : (
          <span className="tag">Sem localização exata — o Maps vai usar o endereço</span>
        )}
      </div>
      <button type="button" className="btn sec" onClick={usarGps} disabled={buscando}>
        {buscando ? 'Buscando…' : '📍 Estou aqui agora — salvar este local'}
      </button>
      <input value={colar} onChange={(e) => aplicarColado(e.target.value)} placeholder="…ou cole coordenadas / link do Google Maps" />
      {msg && <small className="dica">{msg}</small>}
    </div>
  )
}
