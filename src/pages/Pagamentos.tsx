import { useState } from 'react'
import { Sheet, Vazio } from '../components'
import { useDados } from '../store'
import type { Crianca, Pagamento } from '../types'
import { brl, dataBR, dataISO, linkWhats, mesISO, nomeMes, preencher, primeiroNome, somarMes } from '../utils'

type Status = 'pago' | 'atrasado' | 'pendente' | 'futuro'

function status(c: Crianca, mes: string, pago: Pagamento | undefined): Status {
  if (pago) return 'pago'
  const atual = mesISO()
  if (mes < atual) return 'atrasado'
  if (mes > atual) return 'futuro'
  return new Date().getDate() > c.vencimento ? 'atrasado' : 'pendente'
}

const STATUS_ROTULO: Record<Status, string> = { pago: 'Pago', atrasado: 'Atrasado', pendente: 'A vencer', futuro: 'A vencer' }

export default function Pagamentos() {
  const { dados, atualizar } = useDados()
  const [mes, setMes] = useState(mesISO())
  const [recebendo, setRecebendo] = useState<{ c: Crianca; valor: number; data: string } | null>(null)

  const pagosNoMes = new Map(dados.pagamentos.filter((p) => p.mes === mes).map((p) => [p.criancaId, p]))
  const linhas = dados.criancas
    .filter((c) => c.ativo || pagosNoMes.has(c.id))
    .map((c) => {
      const pago = pagosNoMes.get(c.id)
      return { c, pago, st: status(c, mes, pago) }
    })
    .sort((a, b) => {
      const peso: Record<Status, number> = { atrasado: 0, pendente: 1, futuro: 1, pago: 2 }
      return peso[a.st] - peso[b.st] || a.c.vencimento - b.c.vencimento || a.c.nome.localeCompare(b.c.nome)
    })

  const recebido = linhas.reduce((s, l) => s + (l.pago?.valor ?? 0), 0)
  const falta = linhas.filter((l) => !l.pago).reduce((s, l) => s + l.c.mensalidade, 0)
  const atrasados = linhas.filter((l) => l.st === 'atrasado').length

  function confirmarRecebimento() {
    if (!recebendo) return
    const { c, valor, data } = recebendo
    atualizar((d) => ({
      ...d,
      pagamentos: [...d.pagamentos.filter((p) => !(p.criancaId === c.id && p.mes === mes)), { criancaId: c.id, mes, valor, pagoEm: data }],
    }))
    setRecebendo(null)
  }

  function desfazer(c: Crianca) {
    if (!confirm(`Desmarcar o pagamento de ${c.nome} em ${nomeMes(mes)}?`)) return
    atualizar((d) => ({ ...d, pagamentos: d.pagamentos.filter((p) => !(p.criancaId === c.id && p.mes === mes)) }))
  }

  function textoCobranca(c: Crianca) {
    return preencher(dados.config.mensagens.cobranca, {
      responsavel: primeiroNome(c.responsavel),
      crianca: primeiroNome(c.nome),
      mes: nomeMes(mes).toLowerCase(),
      valor: brl(c.mensalidade),
      vencimento: String(c.vencimento),
      motorista: dados.config.motorista || 'tia do transporte',
      pix: dados.config.pix ? `\nPix: ${dados.config.pix}` : '',
    })
  }

  return (
    <div className="pagina">
      <header className="topo">
        <h1>Pagamentos</h1>
      </header>

      <div className="mes-nav">
        <button className="btn-icone" onClick={() => setMes(somarMes(mes, -1))} aria-label="Mês anterior">‹</button>
        <strong>{nomeMes(mes)}</strong>
        <button className="btn-icone" onClick={() => setMes(somarMes(mes, 1))} aria-label="Próximo mês">›</button>
      </div>

      <div className="resumo">
        <div className="cartao">
          <small>Recebido</small>
          <strong className="verde">{brl(recebido)}</strong>
        </div>
        <div className="cartao">
          <small>Falta receber</small>
          <strong>{brl(falta)}</strong>
        </div>
        <div className="cartao">
          <small>Atrasados</small>
          <strong className={atrasados ? 'vermelho' : ''}>{atrasados}</strong>
        </div>
      </div>

      {linhas.length === 0 ? (
        <Vazio>Nenhuma criança ativa.</Vazio>
      ) : (
        <ul className="lista">
          {linhas.map(({ c, pago, st }) => (
            <li key={c.id} className={`pag ${st}`}>
              <div className="linha-entre">
                <div>
                  <strong>{c.nome}</strong>
                  <small>
                    {c.responsavel || '—'} · vence dia {c.vencimento}
                  </small>
                </div>
                <div className="direita">
                  <strong>{brl(pago?.valor ?? c.mensalidade)}</strong>
                  <span className={`tag ${st}`}>{STATUS_ROTULO[st]}</span>
                </div>
              </div>
              <div className="acoes">
                {pago ? (
                  <>
                    <small className="suave">Recebido em {dataBR(pago.pagoEm)}</small>
                    <button className="btn mini sec" onClick={() => desfazer(c)}>Desfazer</button>
                  </>
                ) : (
                  <>
                    <button className="btn mini ok" onClick={() => setRecebendo({ c, valor: c.mensalidade, data: dataISO() })}>✓ Recebi</button>
                    {c.telefone && (
                      <a className="btn mini whats" href={linkWhats(c.telefone, textoCobranca(c))} target="_blank" rel="noreferrer">💬 Cobrar</a>
                    )}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet titulo={recebendo ? `Pagamento · ${recebendo.c.nome}` : ''} aberto={!!recebendo} fechar={() => setRecebendo(null)}>
        {recebendo && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              confirmarRecebimento()
            }}
          >
            <p className="dica">Referente a {nomeMes(mes).toLowerCase()}</p>
            <label>
              Valor recebido (R$)
              <input type="number" inputMode="decimal" min="0" step="0.01" value={recebendo.valor} onChange={(e) => setRecebendo({ ...recebendo, valor: Number(e.target.value) })} />
            </label>
            <label>
              Data
              <input type="date" value={recebendo.data} onChange={(e) => setRecebendo({ ...recebendo, data: e.target.value })} />
            </label>
            <button className="btn grande" type="submit">Confirmar</button>
          </form>
        )}
      </Sheet>
    </div>
  )
}
