import { useEffect, useState } from 'react'
import Ajustes from './pages/Ajustes'
import Criancas from './pages/Criancas'
import Hoje from './pages/Hoje'
import Pagamentos from './pages/Pagamentos'

type Aba = 'hoje' | 'criancas' | 'pagamentos' | 'ajustes'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
}

const ABAS: { id: Aba; icone: string; nome: string }[] = [
  { id: 'hoje', icone: '🚐', nome: 'Rota' },
  { id: 'criancas', icone: '🧒', nome: 'Crianças' },
  { id: 'pagamentos', icone: '💰', nome: 'Pagamentos' },
  { id: 'ajustes', icone: '⚙️', nome: 'Ajustes' },
]

export default function App() {
  const [aba, setAba] = useState<Aba>(() => (location.hash.slice(1) as Aba) || 'hoje')
  const [promptInstalar, setPromptInstalar] = useState<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    history.replaceState(null, '', `#${aba}`)
    window.scrollTo(0, 0)
  }, [aba])

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault()
      setPromptInstalar(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', h)
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])

  const instalar = promptInstalar
    ? async () => {
        await promptInstalar.prompt()
        setPromptInstalar(null)
      }
    : null

  return (
    <>
      <main>
        {aba === 'hoje' && <Hoje />}
        {aba === 'criancas' && <Criancas irAjustes={() => setAba('ajustes')} />}
        {aba === 'pagamentos' && <Pagamentos />}
        {aba === 'ajustes' && <Ajustes instalar={instalar} />}
      </main>
      <nav className="abas">
        {ABAS.map((a) => (
          <button key={a.id} className={aba === a.id ? 'ativo' : ''} onClick={() => setAba(a.id)} aria-current={aba === a.id ? 'page' : undefined}>
            <span aria-hidden>{a.icone}</span>
            {a.nome}
          </button>
        ))}
      </nav>
    </>
  )
}
