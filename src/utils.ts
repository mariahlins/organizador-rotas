import type { Crianca, Escola, Local } from './types'

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)

const dois = (n: number) => String(n).padStart(2, '0')

export function dataISO(d = new Date()) {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
}

export function mesISO(d = new Date()) {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}`
}

export function somarMes(mes: string, delta: number) {
  const [a, m] = mes.split('-').map(Number)
  return mesISO(new Date(a, m - 1 + delta, 1))
}

export function nomeMes(mes: string) {
  const [a, m] = mes.split('-').map(Number)
  const s = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function dataBR(iso: string) {
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

// ---------- WhatsApp ----------

export function telWhats(tel: string) {
  let n = tel.replace(/\D/g, '')
  if (n.startsWith('0')) n = n.replace(/^0+/, '')
  if (n.length === 10 || n.length === 11) n = '55' + n
  return n
}

export function linkWhats(tel: string, texto: string) {
  return `https://wa.me/${telWhats(tel)}?text=${encodeURIComponent(texto)}`
}

export function preencher(modelo: string, vars: Record<string, string>) {
  return modelo.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m))
}

export function primeiroNome(nome: string) {
  return nome.trim().split(/\s+/)[0] ?? ''
}

// ---------- Localização ----------

export function temCoords(l: Local): l is Local & { lat: number; lng: number } {
  return typeof l.lat === 'number' && typeof l.lng === 'number'
}

/** Aceita "lat, lng" ou links longos do Google Maps. */
export function lerCoords(txt: string): { lat: number; lng: number } | null {
  const padroes = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|query|ll|destination|center)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,
    /^\s*(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)\s*$/,
  ]
  for (const p of padroes) {
    const m = txt.match(p)
    if (m) {
      const lat = Number(m[1])
      const lng = Number(m[2])
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng }
    }
  }
  return null
}

export function posicaoAtual(): Promise<{ lat: number; lng: number }> {
  return new Promise((ok, erro) => {
    if (!navigator.geolocation) return erro(new Error('Este aparelho não informa a localização.'))
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }),
      (e) =>
        erro(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? 'Permissão de localização negada. Libere nas configurações do navegador.'
              : 'Não consegui pegar a localização. Tente de novo ao ar livre.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    )
  })
}

export function distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371
  const rad = (x: number) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Vizinho mais próximo: sempre vai para a parada mais perto da anterior. */
export function ordenarPorProximidade<T extends Local>(inicio: { lat: number; lng: number }, itens: T[]): T[] {
  const restantes = itens.filter((i): i is T & { lat: number; lng: number } => temCoords(i))
  const semCoords = itens.filter((i) => !temCoords(i))
  const saida: T[] = []
  let atual: { lat: number; lng: number } = inicio
  while (restantes.length) {
    let melhor = 0
    for (let i = 1; i < restantes.length; i++) {
      if (distKm(atual, restantes[i]) < distKm(atual, restantes[melhor])) melhor = i
    }
    const [prox] = restantes.splice(melhor, 1)
    saida.push(prox)
    atual = prox
  }
  return [...saida, ...semCoords]
}

// ---------- Google Maps ----------

export function ponto(l: Local) {
  return temCoords(l) ? `${l.lat},${l.lng}` : l.endereco
}

export function linkNavegar(l: Local) {
  const u = new URL('https://www.google.com/maps/dir/')
  u.searchParams.set('api', '1')
  u.searchParams.set('destination', ponto(l))
  u.searchParams.set('travelmode', 'driving')
  return u.toString()
}

export function linkVer(l: Local) {
  const u = new URL('https://www.google.com/maps/search/')
  u.searchParams.set('api', '1')
  u.searchParams.set('query', ponto(l))
  return u.toString()
}

/** O app do Google Maps aceita até 9 paradas intermediárias + destino por link. */
export const PARADAS_POR_LINK = 10

/**
 * Gera um ou mais links de rota. O primeiro parte da localização atual;
 * os seguintes partem da última parada do anterior.
 */
export function linksRota(paradas: Local[]): string[] {
  const links: string[] = []
  let origem: Local | null = null
  for (let i = 0; i < paradas.length; i += PARADAS_POR_LINK) {
    const parte = paradas.slice(i, i + PARADAS_POR_LINK)
    const destino = parte[parte.length - 1]
    const meio = parte.slice(0, -1)
    const u = new URL('https://www.google.com/maps/dir/')
    u.searchParams.set('api', '1')
    if (origem) u.searchParams.set('origin', ponto(origem))
    u.searchParams.set('destination', ponto(destino))
    if (meio.length) u.searchParams.set('waypoints', meio.map(ponto).join('|'))
    u.searchParams.set('travelmode', 'driving')
    links.push(u.toString())
    origem = destino
  }
  return links
}

// ---------- Arquivos ----------

export function baixar(nome: string, conteudo: string, tipo: string) {
  const blob = new Blob([conteudo], { type: tipo })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const csvCampo = (v: string | number | undefined) => {
  const s = v === undefined ? '' : String(v)
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export interface ParadaRota {
  tipo: 'casa' | 'escola'
  titulo: string
  local: Local
  crianca?: Crianca
  escola?: Escola
}

/** CSV no formato que o Google My Maps importa (escolhe Título e Latitude/Longitude ou Endereço). */
export function csvMyMaps(paradas: ParadaRota[]) {
  const linhas = [['Ordem', 'Nome', 'Tipo', 'Responsável', 'Telefone', 'Endereço', 'Latitude', 'Longitude']]
  paradas.forEach((p, i) =>
    linhas.push([
      String(i + 1),
      p.titulo,
      p.tipo === 'casa' ? 'Casa' : 'Escola',
      p.crianca?.responsavel ?? '',
      p.crianca?.telefone ?? '',
      p.local.endereco,
      p.local.lat?.toString() ?? '',
      p.local.lng?.toString() ?? '',
    ]),
  )
  return '﻿' + linhas.map((l) => l.map(csvCampo).join(',')).join('\n')
}
