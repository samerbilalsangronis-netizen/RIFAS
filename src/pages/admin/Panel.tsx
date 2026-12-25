import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { BarChart3, Bell, CircleDollarSign, Gauge, Grid3X3, HandCoins, Settings, Users } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAviso, useRpc } from '../../lib/hooks'
import type { Evento, Resumen, Rifa } from '../../lib/tipos'
import { fecha } from '../../lib/util'
import { Marca } from '../../components/Marco'
import { Cargando } from '../../components/ui'
import { Numeros } from './Numeros'
import { Vender } from './Vender'
import { Pagos } from './Pagos'
import { Clientes } from './Clientes'
import { Reportes } from './Reportes'
import { Ajustes } from './Ajustes'
import { Inicio } from './Inicio'

export interface Seccion { rifa: Rifa; resumen: Resumen; refrescar(): Promise<void> }
const MENU = [['', 'Resumen', Gauge], ['numeros', 'Números', Grid3X3], ['vender', 'Vender', HandCoins], ['pagos', 'Pagos', CircleDollarSign], ['clientes', 'Clientes', Users], ['reportes', 'Reportes', BarChart3], ['ajustes', 'Ajustes', Settings]] as const

export default function Panel() {
  const { seccion = '' } = useParams()
  const rifas = useRpc<Rifa[]>('admin_rifas')
  const [elegida, setElegida] = useState('')
  const rifa = rifas.data?.find(r => r.id === elegida) ?? rifas.data?.[0]
  const resumen = useRpc<Resumen>(rifa ? 'admin_resumen' : null, { p_rifa: rifa?.id }, 12000)
  const eventos = useRpc<Evento[]>(rifa ? 'admin_eventos' : null, { p_rifa: rifa?.id }, 12000)
  const avisar = useAviso(); const ultimo = useRef<{ rifa: string; id: number } | null>(null); const [bandeja, setBandeja] = useState(false)

  // Lo que hacen los clientes salta como aviso en cualquier sección del panel.
  useEffect(() => {
    if (!rifa || !eventos.data) return
    const id = eventos.data[0]?.id ?? 0, previo = ultimo.current
    if (previo?.rifa === rifa.id) eventos.data.filter(e => e.id > previo.id && ['pago', 'apartado', 'registro'].includes(e.tipo)).slice(0, 2).forEach(e => avisar(e.texto))
    ultimo.current = { rifa: rifa.id, id }
  }, [eventos.data, rifa, avisar])

  const refrescar = async () => { await Promise.all([rifas.recargar(), resumen.recargar(), eventos.recargar()]) }
  const abrir = async () => { setBandeja(b => !b); const e = eventos.data?.[0]; if (!bandeja && rifa && e && resumen.data?.sin_leer) { await rpc('admin_leer_eventos', { p_rifa: rifa.id, p_hasta: e.id }); void resumen.recargar() } }
  if (rifas.error) return <p role="alert" className="p-10 text-freno">{rifas.error}</p>
  if (!rifas.data) return <Cargando />
  const p = rifa && resumen.data ? { rifa, resumen: resumen.data, refrescar } : null

  return <div className="min-h-screen bg-niebla lg:grid lg:grid-cols-[14rem_1fr]">
    <aside className="no-print sticky top-0 z-30 bg-asfalto text-white lg:h-screen">
      <div className="flex items-center justify-between px-4 py-3 lg:py-6"><Link to="/" aria-label="Ver la página"><Marca /></Link>
        <button onClick={abrir} aria-expanded={bandeja} className="relative grid size-11 place-items-center rounded-md hover:bg-berma" aria-label={`Avisos, ${resumen.data?.sin_leer ?? 0} sin leer`}><Bell />
          {!!resumen.data?.sin_leer && <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-freno px-1 text-xs font-bold">{Math.min(99, resumen.data.sin_leer)}</span>}</button></div>
      <nav className="flex overflow-x-auto lg:flex-col lg:gap-1 lg:px-2">{MENU.map(([ruta, nombre, Icono]) => <NavLink key={ruta} to={`/panel${ruta && '/' + ruta}`} end className={({ isActive }) => `num flex min-h-12 shrink-0 items-center gap-2.5 px-4 text-xl lg:rounded-md ${isActive ? 'bg-senal text-asfalto' : 'hover:bg-berma'}`}><Icono className="size-5" />{nombre}
        {ruta === 'pagos' && !!resumen.data?.pagos_pendientes && <span className="rounded-full bg-freno px-2 text-sm leading-6 text-white">{resumen.data.pagos_pendientes}</span>}</NavLink>)}</nav>
    </aside>
    <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-9">
      {rifas.data.length > 1 && <label className="no-print mb-6 flex flex-wrap items-center gap-3 font-semibold">Rifa <select className="campo !w-auto max-w-full" value={rifa?.id} onChange={e => setElegida(e.target.value)}>{rifas.data.map(r => <option key={r.id} value={r.id}>{r.titulo} ({r.estado})</option>)}</select></label>}
      {bandeja && <section className="no-print mb-8 max-h-96 overflow-auto rounded-lg bg-white p-5"><h2 className="num mb-2 text-2xl">Avisos</h2>{eventos.data?.length ? <ul className="divide-y divide-[#dfe3e6]">{eventos.data.map(e => <li key={e.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span>{e.texto}</span><span className="text-[15px] text-gris">{fecha(e.creado)}</span></li>)}</ul> : <p className="text-gris">Nada por ahora.</p>}</section>}
      {seccion === 'ajustes' || !rifa ? <Ajustes key={rifa?.id ?? 'nueva'} rifa={rifa ?? null} rifas={rifas.data} refrescar={refrescar} elegir={setElegida} />
        : resumen.error ? <p role="alert" className="text-freno">{resumen.error}</p> : !p ? <Cargando />
        : seccion === 'numeros' ? <Numeros key={rifa.id} {...p} /> : seccion === 'vender' ? <Vender key={rifa.id} {...p} /> : seccion === 'pagos' ? <Pagos key={rifa.id} {...p} />
        : seccion === 'clientes' ? <Clientes key={rifa.id} {...p} /> : seccion === 'reportes' ? <Reportes key={rifa.id} {...p} /> : <Inicio {...p} eventos={eventos.data ?? []} />}
    </main></div>
}
