import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { rpc } from '../../lib/api'
import { useAccion, useRpc } from '../../lib/hooks'
import type { Boleto } from '../../lib/tipos'
import { dinero, falta, fecha, placa, whatsapp } from '../../lib/util'
import { Barra, Campo, Cargando, Dialogo, Placa } from '../../components/ui'
import type { Seccion } from './Panel'

type Estado = 'libre' | 'apartado' | 'abonado' | 'pagado'
const estado = (b?: Boleto): Estado => !b ? 'libre' : b.abonado >= b.precio ? 'pagado' : b.abonado > 0 ? 'abonado' : 'apartado'
const COLOR: Record<Estado, string> = { libre: 'bg-white', apartado: 'bg-[#626a70] text-white', abonado: 'bg-senal', pagado: 'bg-via text-white' }

export function Numeros({ rifa, refrescar }: Seccion) {
  const { data, error, recargar } = useRpc<Boleto[]>('admin_boletos', { p_rifa: rifa.id }, 15000)
  const [filtro, setFiltro] = useState<Estado | 'todos'>('todos'); const [busca, setBusca] = useState(''); const [abierto, setAbierto] = useState<number | null>(null)
  const mapa = useMemo(() => new Map((data ?? []).map(b => [b.numero, b])), [data])
  const q = busca.trim().toLowerCase()
  const visibles = Array.from({ length: rifa.total }, (_, i) => i).filter(i => { const b = mapa.get(i)
    return (filtro === 'todos' || estado(b) === filtro) && (!q || placa(i, rifa.total).includes(q) || !!b && `${b.nombre} ${b.telefono} ${b.cedula}`.toLowerCase().includes(q)) })
  if (error) return <p role="alert" className="text-freno">{error}</p>
  if (!data) return <Cargando />
  return <><h1 className="titular mb-6 text-6xl">Números</h1>
    <div className="mb-5 flex flex-wrap gap-3"><input className="campo sm:!w-80" type="search" aria-label="Buscar" placeholder="Número, nombre, teléfono o cédula" value={busca} onChange={e => setBusca(e.target.value)} />
      <div className="flex flex-wrap gap-1.5">{(['todos', 'libre', 'apartado', 'abonado', 'pagado'] as const).map(f => <button key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)} className={`num flex min-h-12 items-center gap-2 rounded-md px-3 text-lg capitalize ${filtro === f ? 'bg-asfalto text-white' : 'bg-white'}`}>{f !== 'todos' && <span className={`size-4 rounded-sm border border-asfalto ${COLOR[f]}`} />}{f}</button>)}</div></div>
    <p className="mb-3 text-gris" aria-live="polite">{visibles.length === 1 ? '1 número' : `${visibles.length} números`}</p>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(3.6rem,1fr))] gap-1.5">{visibles.map(i => { const b = mapa.get(i), e = estado(b)
      return <button key={i} onClick={() => setAbierto(i)} title={b?.nombre} aria-label={`${placa(i, rifa.total)}, ${e}${b ? `, ${b.nombre}` : ''}`} className={`num min-h-11 rounded-md text-xl hover:ring-2 hover:ring-asfalto ${COLOR[e]} ${b && b.en_revision > 0 ? 'ring-2 ring-freno' : ''}`}>{placa(i, rifa.total)}</button> })}</div>
    {!visibles.length && <p className="py-10 text-center text-gris">Nada coincide con esa búsqueda.</p>}
    {abierto !== null && <Detalle numero={abierto} b={mapa.get(abierto)} rifa={rifa} cerrar={() => setAbierto(null)} listo={async () => { await Promise.all([recargar(), refrescar()]) }} />}</>
}

function Detalle({ numero, b, rifa, cerrar, listo }: { numero: number; b?: Boleto; rifa: Seccion['rifa']; cerrar(): void; listo(): Promise<void> }) {
  const { ocupado, correr } = useAccion(); const n = placa(numero, rifa.total)
  if (!b) return <Dialogo titulo={`${n} está libre`} cerrar={cerrar}><p className="mb-6">Nadie lo ha tomado.</p>{rifa.estado === 'activa' && <Link className="btn btn-negro" to={`/panel/vender?n=${n}`}>Vender este número</Link>}</Dialogo>
  const saldo = +(b.precio - b.abonado - b.en_revision).toFixed(2)
  const abonar = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget)
    if (await correr(() => rpc('admin_abonar', { p_rifa: rifa.id, p_numero: numero, p_monto: Number(f.get('monto')), p_metodo: f.get('metodo'), p_referencia: f.get('ref') }), 'Abono registrado.')) { await listo(); cerrar() } }
  const liberar = async () => { if (!confirm(`¿Liberar el ${n} de ${b.nombre}?${b.abonado > 0 ? ` Ya abonó ${dinero(b.abonado)}: ese dinero seguirá en los reportes y la devolución la manejas tú.` : ''}`)) return
    if (await correr(() => rpc('admin_liberar', { p_rifa: rifa.id, p_numero: numero }), `El ${n} volvió a la venta.`)) { await listo(); cerrar() } }
  return <Dialogo titulo={b.nombre} cerrar={cerrar}>
    <div className="flex items-center gap-5"><Placa className="text-6xl">{n}</Placa><div className="flex-1"><Barra pagado={b.abonado} revision={b.en_revision} total={b.precio} /><p className="mt-2">{dinero(b.abonado)} de {dinero(b.precio)}{b.en_revision > 0 && `, ${dinero(b.en_revision)} por revisar`}</p>{b.vence && <p className="text-freno">Vence en {falta(b.vence)}</p>}</div></div>
    <p className="mt-5 text-gris">{b.cedula || 'Sin cédula'} · {b.telefono || 'Sin teléfono'}<br />Tomado {b.origen === 'web' ? 'en la página' : 'en el panel'} el {fecha(b.creado)}</p>
    {saldo > 0 && rifa.estado !== 'sorteada' && <form onSubmit={abonar} className="mt-6 grid gap-3 border-t-2 border-asfalto pt-5 sm:grid-cols-3"><Campo etiqueta="Abono ($)"><input name="monto" className="campo" type="number" step="0.01" min="0.01" max={saldo} defaultValue={saldo} required /></Campo><Campo etiqueta="Método"><input name="metodo" className="campo" defaultValue="Efectivo" required /></Campo><Campo etiqueta="Referencia"><input name="ref" className="campo" /></Campo><button className="btn btn-negro sm:col-span-3" disabled={ocupado}>Registrar abono</button></form>}
    <div className="mt-5 flex flex-wrap gap-3">{b.telefono && <a className="btn btn-linea btn-chico" target="_blank" rel="noreferrer" href={whatsapp(b.telefono, `Hola ${b.nombre}, te escribo por tu número ${n} de ${rifa.titulo}.${saldo > 0 ? ` Te falta por pagar ${dinero(saldo)}.` : ''}`)}>WhatsApp</a>}
      {rifa.estado !== 'sorteada' && <button className="btn btn-chico text-freno hover:bg-freno hover:text-white" onClick={liberar} disabled={ocupado}>Liberar número</button>}</div></Dialogo>
}
