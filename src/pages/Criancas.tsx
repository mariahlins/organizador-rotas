import { useState } from 'react'
import { LocalCampo, Sheet, Vazio } from '../components'
import { useDados } from '../store'
import type { Crianca, Turno } from '../types'
import { TURNO_NOME } from '../types'
import { brl, temCoords, uid } from '../utils'

function nova(escolaId: string): Crianca {
  return {
    id: uid(),
    nome: '',
    responsavel: '',
    telefone: '',
    escolaId,
    turno: 'manha',
    endereco: '',
    mensalidade: 0,
    vencimento: 10,
    obs: '',
    ativo: true,
  }
}

export default function Criancas({ irAjustes }: { irAjustes: () => void }) {
  const { dados, atualizar } = useDados()
  const [editando, setEditando] = useState<Crianca | null>(null)
  const [busca, setBusca] = useState('')
  const escolaPorId = new Map(dados.escolas.map((e) => [e.id, e]))

  const filtradas = dados.criancas
    .filter((c) => `${c.nome} ${c.responsavel}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => a.nome.localeCompare(b.nome))

  function salvar() {
    if (!editando || !editando.nome.trim()) return
    const c = { ...editando, nome: editando.nome.trim(), responsavel: editando.responsavel.trim() }
    atualizar((d) => ({
      ...d,
      criancas: d.criancas.some((x) => x.id === c.id) ? d.criancas.map((x) => (x.id === c.id ? c : x)) : [...d.criancas, c],
    }))
    setEditando(null)
  }

  function excluir(c: Crianca) {
    if (!confirm(`Excluir ${c.nome}? Os pagamentos registrados dela também serão apagados.`)) return
    atualizar((d) => ({
      ...d,
      criancas: d.criancas.filter((x) => x.id !== c.id),
      pagamentos: d.pagamentos.filter((p) => p.criancaId !== c.id),
    }))
    setEditando(null)
  }

  const existe = editando && dados.criancas.some((x) => x.id === editando.id)
  const set = <K extends keyof Crianca>(k: K, v: Crianca[K]) => setEditando((e) => (e ? { ...e, [k]: v } : e))

  return (
    <div className="pagina">
      <header className="topo">
        <h1>Crianças</h1>
        <button className="btn" onClick={() => setEditando(nova(dados.escolas[0]?.id ?? ''))}>+ Nova</button>
      </header>

      {dados.escolas.length === 0 && (
        <div className="cartao aviso">
          Comece cadastrando as <b>escolas</b>.{' '}
          <button className="link" onClick={irAjustes}>Ir para Ajustes →</button>
        </div>
      )}

      {dados.criancas.length > 4 && (
        <input className="busca" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="🔎 Buscar criança ou responsável" />
      )}

      {dados.criancas.length === 0 ? (
        <Vazio>Nenhuma criança cadastrada ainda.</Vazio>
      ) : (
        (['manha', 'tarde'] as Turno[]).map((t) => {
          const doTurno = filtradas.filter((c) => c.turno === t)
          if (!doTurno.length) return null
          return (
            <section key={t}>
              <h2 className="secao">{t === 'manha' ? '☀️' : '🌇'} {TURNO_NOME[t]} · {doTurno.filter((c) => c.ativo).length}</h2>
              <ul className="lista">
                {doTurno.map((c) => (
                  <li key={c.id}>
                    <button className={`item ${c.ativo ? '' : 'inativo'}`} onClick={() => setEditando({ ...c })}>
                      <div>
                        <strong>{c.nome}</strong>
                        <small>
                          {c.responsavel || 'sem responsável'} · {escolaPorId.get(c.escolaId)?.nome ?? 'sem escola'}
                        </small>
                      </div>
                      <div className="direita">
                        <small>{brl(c.mensalidade)}</small>
                        {!c.ativo ? <span className="tag">inativa</span> : !temCoords(c) && <span className="tag alerta">sem 📍</span>}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      )}

      <Sheet titulo={existe ? 'Editar criança' : 'Nova criança'} aberto={!!editando} fechar={() => setEditando(null)}>
        {editando && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              salvar()
            }}
          >
            <label>
              Nome da criança *
              <input value={editando.nome} onChange={(e) => set('nome', e.target.value)} required autoFocus />
            </label>
            <label>
              Responsável
              <input value={editando.responsavel} onChange={(e) => set('responsavel', e.target.value)} placeholder="Ex.: Ana (mãe)" />
            </label>
            <label>
              WhatsApp do responsável
              <input type="tel" inputMode="tel" value={editando.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(82) 99999-9999" />
            </label>
            <div className="dupla">
              <label>
                Turno
                <select value={editando.turno} onChange={(e) => set('turno', e.target.value as Turno)}>
                  <option value="manha">Manhã</option>
                  <option value="tarde">Tarde</option>
                </select>
              </label>
              <label>
                Escola
                <select value={editando.escolaId} onChange={(e) => set('escolaId', e.target.value)}>
                  <option value="">—</option>
                  {dados.escolas.map((e) => (
                    <option key={e.id} value={e.id}>{e.nome}</option>
                  ))}
                </select>
              </label>
            </div>

            <LocalCampo rotulo="Endereço de casa" valor={editando} mudar={(l) => setEditando((e) => (e ? { ...e, endereco: l.endereco, lat: l.lat, lng: l.lng } : e))} />

            <div className="dupla">
              <label>
                Mensalidade (R$)
                <input type="number" inputMode="decimal" min="0" step="0.01" value={editando.mensalidade || ''} onChange={(e) => set('mensalidade', Number(e.target.value))} />
              </label>
              <label>
                Vence todo dia
                <input type="number" inputMode="numeric" min="1" max="31" value={editando.vencimento} onChange={(e) => set('vencimento', Math.min(31, Math.max(1, Number(e.target.value) || 1)))} />
              </label>
            </div>
            <label>
              Observações
              <textarea rows={2} value={editando.obs} onChange={(e) => set('obs', e.target.value)} placeholder="Ex.: portão azul; avó busca na quarta" />
            </label>
            <label className="check">
              <input type="checkbox" checked={editando.ativo} onChange={(e) => set('ativo', e.target.checked)} />
              Ativa (aparece na rota e nos pagamentos)
            </label>

            <button className="btn grande" type="submit">Salvar</button>
            {existe && (
              <button type="button" className="btn texto perigo" onClick={() => excluir(editando)}>Excluir criança</button>
            )}
          </form>
        )}
      </Sheet>
    </div>
  )
}
