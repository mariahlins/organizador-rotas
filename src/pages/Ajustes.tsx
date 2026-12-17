import { useRef, useState } from 'react'
import { LocalCampo, Sheet } from '../components'
import { MENSAGENS_PADRAO, normalizar, useDados } from '../store'
import type { Escola, MsgChave } from '../types'
import { baixar, dataISO, temCoords, uid } from '../utils'

const MSG_NOMES: Record<MsgChave, string> = {
  chegando: 'Ida · estou chegando',
  cheguei: 'Ida · cheguei',
  naEscola: 'Ida · já está na escola',
  saindoEscola: 'Volta · peguei na escola',
  chegandoCasa: 'Volta · chegando em casa',
  entregue: 'Volta · entregue em casa',
  naoVai: 'Confirmar falta',
  cobranca: 'Cobrança da mensalidade',
}

export default function Ajustes({ instalar }: { instalar: (() => void) | null }) {
  const { dados, atualizar, substituir } = useDados()
  const [escola, setEscola] = useState<Escola | null>(null)
  const [msgsAbertas, setMsgsAbertas] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const instalado = window.matchMedia('(display-mode: standalone)').matches

  const setConfig = (k: 'motorista' | 'pix', v: string) => atualizar((d) => ({ ...d, config: { ...d.config, [k]: v } }))

  function salvarEscola() {
    if (!escola || !escola.nome.trim()) return
    const e = { ...escola, nome: escola.nome.trim() }
    atualizar((d) => ({
      ...d,
      escolas: d.escolas.some((x) => x.id === e.id) ? d.escolas.map((x) => (x.id === e.id ? e : x)) : [...d.escolas, e],
    }))
    setEscola(null)
  }

  function excluirEscola(e: Escola) {
    const usadas = dados.criancas.filter((c) => c.escolaId === e.id).length
    if (!confirm(usadas ? `${usadas} criança(s) estão nesta escola e ficarão sem escola. Excluir mesmo assim?` : `Excluir ${e.nome}?`)) return
    atualizar((d) => ({
      ...d,
      escolas: d.escolas.filter((x) => x.id !== e.id),
      criancas: d.criancas.map((c) => (c.escolaId === e.id ? { ...c, escolaId: '' } : c)),
    }))
    setEscola(null)
  }

  function exportar() {
    baixar(`rota-escolar-backup-${dataISO()}.json`, JSON.stringify(dados, null, 2), 'application/json')
  }

  async function importar(f: File) {
    try {
      const novo = normalizar(JSON.parse(await f.text()))
      if (!confirm(`Restaurar backup com ${novo.criancas.length} criança(s) e ${novo.escolas.length} escola(s)? Os dados atuais serão substituídos.`)) return
      substituir(novo)
      alert('Backup restaurado ✓')
    } catch {
      alert('Arquivo inválido.')
    }
  }

  const existeEscola = escola && dados.escolas.some((x) => x.id === escola.id)

  return (
    <div className="pagina">
      <header className="topo">
        <h1>Ajustes</h1>
      </header>

      {!instalado && (
        <section className="cartao destaque">
          <strong>📲 Instalar no celular</strong>
          {instalar ? (
            <button className="btn grande" onClick={instalar}>Instalar app</button>
          ) : ios ? (
            <p className="dica">No Safari, toque em <b>Compartilhar</b> (□↑) e depois em <b>Adicionar à Tela de Início</b>.</p>
          ) : (
            <p className="dica">No Chrome, abra o menu ⋮ e toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
          )}
        </section>
      )}

      <section className="cartao form">
        <label>
          Seu nome (aparece nas mensagens)
          <input value={dados.config.motorista} onChange={(e) => setConfig('motorista', e.target.value)} placeholder="Ex.: Tia Carla" />
        </label>
        <label>
          Chave Pix (vai na mensagem de cobrança)
          <input value={dados.config.pix} onChange={(e) => setConfig('pix', e.target.value)} placeholder="CPF, celular, e-mail ou chave aleatória" />
        </label>
      </section>

      <h2 className="secao">🏫 Escolas</h2>
      <ul className="lista">
        {dados.escolas.map((e) => (
          <li key={e.id}>
            <button className="item" onClick={() => setEscola({ ...e })}>
              <div>
                <strong>{e.nome}</strong>
                <small>{e.endereco || 'sem endereço'}</small>
              </div>
              {!temCoords(e) && <span className="tag alerta">sem 📍</span>}
            </button>
          </li>
        ))}
      </ul>
      <button className="btn sec" onClick={() => setEscola({ id: uid(), nome: '', endereco: '' })}>+ Nova escola</button>

      <h2 className="secao">💬 Mensagens</h2>
      <section className="cartao">
        <p className="dica">
          Textos prontos do WhatsApp. Use <code>{'{crianca}'}</code>, <code>{'{responsavel}'}</code>, <code>{'{motorista}'}</code>
          {' '}e, na cobrança, <code>{'{mes}'}</code>, <code>{'{valor}'}</code>, <code>{'{vencimento}'}</code>, <code>{'{pix}'}</code>.
        </p>
        <button className="btn sec" onClick={() => setMsgsAbertas(true)}>Editar mensagens</button>
      </section>

      <h2 className="secao">💾 Backup</h2>
      <section className="cartao pilha">
        <p className="dica">Os dados ficam só neste celular. Faça backup de vez em quando (mande o arquivo para você mesma no WhatsApp ou Drive).</p>
        <button className="btn sec" onClick={exportar}>⬇️ Salvar backup</button>
        <button className="btn sec" onClick={() => arquivo.current?.click()}>⬆️ Restaurar backup</button>
        <input
          ref={arquivo}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) importar(f)
            e.target.value = ''
          }}
        />
      </section>

      <Sheet titulo={existeEscola ? 'Editar escola' : 'Nova escola'} aberto={!!escola} fechar={() => setEscola(null)}>
        {escola && (
          <form
            className="form"
            onSubmit={(ev) => {
              ev.preventDefault()
              salvarEscola()
            }}
          >
            <label>
              Nome *
              <input value={escola.nome} onChange={(ev) => setEscola({ ...escola, nome: ev.target.value })} required autoFocus />
            </label>
            <LocalCampo valor={escola} mudar={(l) => setEscola({ ...escola, endereco: l.endereco, lat: l.lat, lng: l.lng })} />
            <button className="btn grande" type="submit">Salvar</button>
            {existeEscola && (
              <button type="button" className="btn texto perigo" onClick={() => excluirEscola(escola)}>Excluir escola</button>
            )}
          </form>
        )}
      </Sheet>

      <Sheet titulo="Mensagens" aberto={msgsAbertas} fechar={() => setMsgsAbertas(false)}>
        <div className="form">
          {(Object.keys(MSG_NOMES) as MsgChave[]).map((k) => (
            <label key={k}>
              {MSG_NOMES[k]}
              <textarea
                rows={3}
                value={dados.config.mensagens[k]}
                onChange={(e) => atualizar((d) => ({ ...d, config: { ...d.config, mensagens: { ...d.config.mensagens, [k]: e.target.value } } }))}
              />
            </label>
          ))}
          <button
            className="btn texto"
            onClick={() => {
              if (confirm('Voltar todas as mensagens ao texto original?')) atualizar((d) => ({ ...d, config: { ...d.config, mensagens: { ...MENSAGENS_PADRAO } } }))
            }}
          >
            Restaurar textos originais
          </button>
        </div>
      </Sheet>
    </div>
  )
}
