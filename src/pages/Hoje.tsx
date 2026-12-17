import { useMemo, useState } from 'react'
import { Sheet, Vazio } from '../components'
import { useDados } from '../store'
import type { Crianca, Escola, MsgChave, Sentido, Turno } from '../types'
import { TURNO_NOME } from '../types'
import {
  baixar,
  csvMyMaps,
  dataISO,
  linkNavegar,
  linksRota,
  linkWhats,
  ordenarPorProximidade,
  posicaoAtual,
  preencher,
  primeiroNome,
  temCoords,
  type ParadaRota,
} from '../utils'

const MSG_ROTULO: Record<MsgChave, string> = {
  chegando: '🚐 Estou chegando',
  cheguei: '📍 Cheguei, estou na frente',
  naEscola: '🏫 Já está na escola',
  saindoEscola: '🎒 Peguei na escola',
  chegandoCasa: '🏠 Chegando em casa',
  entregue: '✅ Entregue em casa',
  naoVai: '❓ Confirmar que não vai',
  cobranca: '💰 Cobrança',
}

const MSGS_SENTIDO: Record<Sentido, MsgChave[]> = {
  ida: ['chegando', 'cheguei', 'naEscola', 'naoVai'],
  volta: ['saindoEscola', 'chegandoCasa', 'entregue'],
}

function viagemAgora(): { turno: Turno; sentido: Sentido } {
  const h = new Date().getHours()
  if (h < 10) return { turno: 'manha', sentido: 'ida' }
  if (h < 13) return { turno: 'manha', sentido: 'volta' }
  if (h < 16) return { turno: 'tarde', sentido: 'ida' }
  return { turno: 'tarde', sentido: 'volta' }
}

export default function Hoje() {
  const { dados, atualizar } = useDados()
  const inicial = useMemo(viagemAgora, [])
  const [turno, setTurno] = useState<Turno>(inicial.turno)
  const [sentido, setSentido] = useState<Sentido>(inicial.sentido)
  const [avisar, setAvisar] = useState<Crianca | null>(null)
  const [avisarTodos, setAvisarTodos] = useState<MsgChave | null>(null)
  const [enviados, setEnviados] = useState<Set<string>>(new Set())
  const [aviso, setAviso] = useState('')

  const hoje = dataISO()
  const chaveOrdem = `${turno}-${sentido}`
  const chaveFeito = `${hoje}-${turno}-${sentido}`
  const ausentes = new Set(dados.ausencias[hoje] ?? [])
  const feitos = new Set(dados.feitos[chaveFeito] ?? [])
  const escolaPorId = new Map(dados.escolas.map((e) => [e.id, e]))

  const ordem = dados.ordens[chaveOrdem] ?? []
  const lista = dados.criancas
    .filter((c) => c.ativo && c.turno === turno)
    .sort((a, b) => {
      const ia = ordem.indexOf(a.id)
      const ib = ordem.indexOf(b.id)
      if (ia === -1 && ib === -1) return a.nome.localeCompare(b.nome)
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
  const presentes = lista.filter((c) => !ausentes.has(c.id))

  const escolas: Escola[] = []
  for (const c of presentes) {
    const e = escolaPorId.get(c.escolaId)
    if (e && !escolas.includes(e)) escolas.push(e)
  }

  const paradaCasa = (c: Crianca): ParadaRota => ({ tipo: 'casa', titulo: c.nome, local: c, crianca: c })
  const paradaEscola = (e: Escola): ParadaRota => ({ tipo: 'escola', titulo: e.nome, local: e, escola: e })

  const todasParadas: ParadaRota[] =
    sentido === 'ida'
      ? [...presentes.map(paradaCasa), ...escolas.map(paradaEscola)]
      : [...escolas.map(paradaEscola), ...presentes.map(paradaCasa)]

  // Para o link: só o que falta. Na volta, as escolas saem quando já começou a entregar.
  const faltam = presentes.filter((c) => !feitos.has(c.id))
  const paradasRestantes: ParadaRota[] =
    sentido === 'ida'
      ? [...faltam.map(paradaCasa), ...escolas.map(paradaEscola)]
      : [...(feitos.size === 0 ? escolas.map(paradaEscola) : []), ...faltam.map(paradaCasa)]
  const links = linksRota(paradasRestantes.map((p) => p.local))

  function salvarOrdem(ids: string[]) {
    atualizar((d) => ({ ...d, ordens: { ...d.ordens, [chaveOrdem]: ids } }))
  }

  function mover(id: string, delta: number) {
    const ids = lista.map((c) => c.id)
    const i = ids.indexOf(id)
    const j = i + delta
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    salvarOrdem(ids)
  }

  function alternar(campo: 'ausencias' | 'feitos', chave: string, id: string) {
    atualizar((d) => {
      const atual = new Set(d[campo][chave] ?? [])
      if (atual.has(id)) atual.delete(id)
      else atual.add(id)
      return { ...d, [campo]: { ...d[campo], [chave]: [...atual] } }
    })
  }

  async function otimizar() {
    setAviso('')
    const comCoords = lista.filter(temCoords)
    if (comCoords.length < 2) {
      setAviso('Para organizar sozinho, salve a localização exata (📍) de pelo menos 2 crianças.')
      return
    }
    try {
      let inicio: { lat: number; lng: number }
      const escolaComCoords = escolas.find(temCoords)
      if (sentido === 'volta' && escolaComCoords && temCoords(escolaComCoords)) inicio = { lat: escolaComCoords.lat, lng: escolaComCoords.lng }
      else inicio = await posicaoAtual()
      const nova = ordenarPorProximidade(inicio, lista)
      salvarOrdem(nova.map((c) => c.id))
      setAviso(
        sentido === 'ida'
          ? 'Ordem organizada a partir de onde você está (mais perto primeiro).'
          : 'Ordem organizada a partir da escola (mais perto primeiro).',
      )
    } catch (e) {
      setAviso((e as Error).message)
    }
  }

  function textoMsg(chave: MsgChave, c: Crianca) {
    const e = escolaPorId.get(c.escolaId)
    return preencher(dados.config.mensagens[chave], {
      crianca: primeiroNome(c.nome),
      responsavel: primeiroNome(c.responsavel),
      motorista: dados.config.motorista || 'tia do transporte',
      escola: e?.nome ?? 'escola',
    })
  }

  function exportarCsv() {
    const nome = `rota-${hoje}-${turno}-${sentido}.csv`
    baixar(nome, csvMyMaps(todasParadas), 'text/csv;charset=utf-8')
  }

  const rotuloFeito = sentido === 'ida' ? 'Embarcou' : 'Entregue'

  return (
    <div className="pagina">
      <header className="topo">
        <div>
          <p className="sobre">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (l) => l.toUpperCase())}</p>
          <h1>Rota do dia</h1>
        </div>
      </header>

      <div className="segmentos">
        {(['manha', 'tarde'] as Turno[]).map((t) => (
          <button key={t} className={t === turno ? 'ativo' : ''} onClick={() => setTurno(t)}>
            {t === 'manha' ? '☀️' : '🌇'} {TURNO_NOME[t]}
          </button>
        ))}
      </div>
      <div className="segmentos">
        <button className={sentido === 'ida' ? 'ativo' : ''} onClick={() => setSentido('ida')}>🏠 → 🏫 Ida</button>
        <button className={sentido === 'volta' ? 'ativo' : ''} onClick={() => setSentido('volta')}>🏫 → 🏠 Volta</button>
      </div>

      {lista.length === 0 ? (
        <Vazio>
          Nenhuma criança no turno da {TURNO_NOME[turno].toLowerCase()}.
          <br />
          Cadastre na aba <b>Crianças</b>.
        </Vazio>
      ) : (
        <>
          <section className="cartao destaque">
            <div className="linha-entre">
              <strong>
                {feitos.size}/{presentes.length} {sentido === 'ida' ? 'embarcaram' : 'entregues'}
              </strong>
              {ausentes.size > 0 && <span className="tag">{lista.filter((c) => ausentes.has(c.id)).length} não vão</span>}
            </div>
            {paradasRestantes.length === 0 ? (
              <p className="dica">Viagem concluída! 🎉</p>
            ) : (
              <div className="pilha">
                {links.map((l, i) => (
                  <a key={l} className="btn grande" href={l} target="_blank" rel="noreferrer">
                    🗺️ Abrir rota no Google Maps{links.length > 1 ? ` (parte ${i + 1} de ${links.length})` : ''}
                  </a>
                ))}
                {links.length > 1 && <small className="dica">O Maps aceita até 10 paradas por vez. Ao terminar a parte 1, abra a parte 2.</small>}
              </div>
            )}
            <div className="linha-botoes">
              <button className="btn sec" onClick={otimizar}>✨ Organizar pela distância</button>
              <button className="btn sec" onClick={exportarCsv}>⬇️ Planilha p/ My Maps</button>
            </div>
            {aviso && <small className="dica">{aviso}</small>}
          </section>

          <div className="linha-botoes">
            {MSGS_SENTIDO[sentido]
              .filter((k) => k === 'naEscola' || k === 'saindoEscola')
              .map((k) => (
                <button
                  key={k}
                  className="btn sec"
                  onClick={() => {
                    setEnviados(new Set())
                    setAvisarTodos(k)
                  }}
                >
                  📣 Avisar todos: {MSG_ROTULO[k].slice(2).trim().toLowerCase()}
                </button>
              ))}
          </div>

          <ol className="paradas">
            {sentido === 'volta' &&
              escolas.map((e) => (
                <li key={e.id} className="parada escola">
                  <span className="num">🏫</span>
                  <div className="parada-info">
                    <strong>{e.nome}</strong>
                    <small>{e.endereco}</small>
                  </div>
                  <a className="btn-icone" href={linkNavegar(e)} target="_blank" rel="noreferrer" aria-label={`Navegar até ${e.nome}`}>🧭</a>
                </li>
              ))}

            {lista.map((c, i) => {
              const ausente = ausentes.has(c.id)
              const feito = feitos.has(c.id)
              const escola = escolaPorId.get(c.escolaId)
              return (
                <li key={c.id} className={`parada ${ausente ? 'ausente' : ''} ${feito ? 'feito' : ''}`}>
                  <div className="mover">
                    <button className="btn-icone peq" onClick={() => mover(c.id, -1)} disabled={i === 0} aria-label="Subir">▲</button>
                    <span className="num">{i + 1}</span>
                    <button className="btn-icone peq" onClick={() => mover(c.id, 1)} disabled={i === lista.length - 1} aria-label="Descer">▼</button>
                  </div>
                  <div className="parada-info">
                    <strong>{c.nome}</strong>
                    <small>{c.endereco || (temCoords(c) ? '📍 localização salva' : 'sem endereço')}</small>
                    <small className="suave">
                      {c.responsavel}
                      {escola ? ` · ${escola.nome}` : ''}
                    </small>
                    {c.obs && <small className="obs">📝 {c.obs}</small>}
                    <div className="acoes">
                      {!ausente && (
                        <button className={`btn mini ${feito ? 'ok' : ''}`} onClick={() => alternar('feitos', chaveFeito, c.id)}>
                          {feito ? `✓ ${rotuloFeito}` : rotuloFeito}
                        </button>
                      )}
                      {!ausente && c.telefone && (
                        <button className="btn mini whats" onClick={() => setAvisar(c)}>💬 Avisar</button>
                      )}
                      {!ausente && (
                        <a className="btn mini sec" href={linkNavegar(c)} target="_blank" rel="noreferrer">🧭 Ir</a>
                      )}
                      <button className="btn mini sec" onClick={() => alternar('ausencias', hoje, c.id)}>
                        {ausente ? '↩️ Vai sim' : '🚫 Não vai hoje'}
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}

            {sentido === 'ida' &&
              escolas.map((e) => (
                <li key={e.id} className="parada escola">
                  <span className="num">🏫</span>
                  <div className="parada-info">
                    <strong>{e.nome}</strong>
                    <small>{e.endereco}</small>
                  </div>
                  <a className="btn-icone" href={linkNavegar(e)} target="_blank" rel="noreferrer" aria-label={`Navegar até ${e.nome}`}>🧭</a>
                </li>
              ))}
          </ol>

          {feitos.size > 0 && (
            <button className="btn texto" onClick={() => atualizar((d) => ({ ...d, feitos: { ...d.feitos, [chaveFeito]: [] } }))}>
              Recomeçar esta viagem
            </button>
          )}
        </>
      )}

      <Sheet titulo={avisar ? `Avisar ${avisar.responsavel || 'responsável'}` : ''} aberto={!!avisar} fechar={() => setAvisar(null)}>
        {avisar && (
          <div className="pilha">
            {MSGS_SENTIDO[sentido].map((k) => (
              <a key={k} className="msg-opcao" href={linkWhats(avisar.telefone, textoMsg(k, avisar))} target="_blank" rel="noreferrer" onClick={() => setAvisar(null)}>
                <strong>{MSG_ROTULO[k]}</strong>
                <small>{textoMsg(k, avisar)}</small>
              </a>
            ))}
            <a className="btn sec" href={`tel:${avisar.telefone.replace(/[^\d+]/g, '')}`}>📞 Ligar</a>
          </div>
        )}
      </Sheet>

      <Sheet titulo={avisarTodos ? MSG_ROTULO[avisarTodos] : ''} aberto={!!avisarTodos} fechar={() => setAvisarTodos(null)}>
        {avisarTodos && (
          <div className="pilha">
            <small className="dica">Toque em cada um: o WhatsApp abre com a mensagem pronta, é só enviar e voltar.</small>
            {presentes.filter((c) => c.telefone).map((c) => (
              <a
                key={c.id}
                className={`msg-opcao ${enviados.has(c.id) ? 'enviado' : ''}`}
                href={linkWhats(c.telefone, textoMsg(avisarTodos, c))}
                target="_blank"
                rel="noreferrer"
                onClick={() => setEnviados((s) => new Set(s).add(c.id))}
              >
                <strong>{enviados.has(c.id) ? '✓ ' : ''}{c.responsavel || c.nome}</strong>
                <small>{textoMsg(avisarTodos, c)}</small>
              </a>
            ))}
          </div>
        )}
      </Sheet>
    </div>
  )
}
