import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Shuffle } from 'lucide-react'
import { rpc } from '../../lib/api'
import { useAccion, useAviso, useRpc } from '../../lib/hooks'
import type { Cliente, Metodo, Tomado } from '../../lib/tipos'
import { dinero, placa, whatsapp } from '../../lib/util'
import { DialogoRecibo } from '../../components/Recibo'
import { Campo } from '../../components/ui'
import type { Seccion } from './Panel'

export function Vender({ rifa, refrescar }: Seccion) {
  const [params] = useSearchParams(); const avisar = useAviso(); const { ocupado, correr } = useAccion()
  const tomados = useRpc<Tomado[]>('numeros_tomados', { p_rifa: rifa.id }, 15000); const clientes = useRpc<Cliente[]>('admin_clientes', { p_rifa: rifa.id }); const metodos = useRpc<Metodo[]>('admin_metodos')
  const [texto, setTexto] = useState(params.get('n') ?? ''); const [cliente, setCliente] = useState<Cliente | null>(null); const [nombre, setNombre] = useState('')
  const [pago, setPago] = useState<'todo' | 'abono' | 'nada'>('todo'); const [abono, setAbono] = useState(''); const [vuelta, setVuelta] = useState(0); const [recibo, setRecibo] = useState<{ tel: string; texto: string; pago: string | null; nota: string } | null>(null); const [ver, setVer] = useState(false)
  const nums = useMemo(() => [...new Set((texto.match(/\d+/g) ?? []).map(Number))], [texto]); const ocupados = new Set(tomados.data?.map(t => t[0]))
  const malos = nums.filter(n => n >= rifa.total || ocupados.has(n)); const total = nums.length * rifa.precio; const monto = pago === 'todo' ? total : pago === 'abono' ? Number(abono) || 0 : 0
  const sugeridos = !cliente && nombre.trim().length > 1 ? clientes.data?.filter(c => `${c.nombre} ${c.telefono} ${c.cedula}`.toLowerCase().includes(nombre.trim().toLowerCase())).slice(0, 5) ?? [] : []
  const azar = () => { const l = Array.from({ length: rifa.total }, (_, i) => i).filter(i => !ocupados.has(i) && !nums.includes(i)); if (!l.length) return avisar('No quedan números libres.', 'mal'); const x = l[crypto.getRandomValues(new Uint32Array(1))[0] % l.length]; setTexto(t => (t.trim() ? t.trim() + ' ' : '') + placa(x, rifa.total)) }
  const vender = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = (k: string) => String(f.get(k) ?? '')
    const lista = nums.map(n => placa(n, rifa.total)).join(', '); const quien = cliente?.nombre ?? nombre.trim(), tel = cliente?.telefono ?? v('telefono')
    let id: string | null = null
    if (await correr(async () => { id = await rpc<string | null>('admin_vender', { p_rifa: rifa.id, p_numeros: nums, p_cliente: cliente?.id ?? null, p_nombre: nombre, p_telefono: v('telefono'), p_cedula: v('cedula'), p_monto: monto, p_metodo: v('metodo'), p_referencia: v('ref') }) }, `Vendido a ${quien}: ${lista}`)) {
      // El abono llena los números en orden: los que no alcanzó a cubrir siguen con plazo.
      const sinPago = monto > 0 ? [...nums].sort((a, b) => a - b).slice(Math.ceil(monto / rifa.precio)) : []
      const nota = sinPago.length ? `${sinPago.length === 1 ? 'También apartaste el' : 'También apartaste los'} ${sinPago.map(n => placa(n, rifa.total)).join(', ')} por ${rifa.horas_apartado} horas, sin pago todavía.` : ''
      setRecibo({ tel, pago: id, nota, texto: `Hola ${quien}, tus números de ${rifa.titulo} son: ${lista}. Pagado: ${dinero(monto)} de ${dinero(total)}. ¡Suerte!` })
      setTexto(''); setCliente(null); setNombre(''); setPago('todo'); setAbono(''); setVuelta(x => x + 1) }
    await Promise.all([refrescar(), tomados.recargar(), clientes.recargar()]) }
  if (rifa.estado !== 'activa') return <><h1 className="titular mb-4 text-6xl">Vender</h1><p>Esta rifa no está a la venta. Actívala en Ajustes.</p></>
  return <><h1 className="titular mb-6 text-6xl">Vender</h1>
    {recibo && <div className="mb-6 flex max-w-3xl flex-wrap items-center justify-between gap-4 rounded-lg bg-via p-5 text-white"><p className="font-semibold">{recibo.pago ? 'Venta registrada.' : 'Apartado registrado.'}{recibo.nota && <span className="block font-normal">El abono no alcanzó para todos. {recibo.nota.replace('También apartaste', 'Se apartaron')}</span>}</p>{recibo.pago ? <button className="btn btn-senal btn-chico" onClick={() => setVer(true)}>Ver recibo</button> : recibo.tel && <a className="btn btn-senal btn-chico" target="_blank" rel="noreferrer" href={whatsapp(recibo.tel, recibo.texto)}>Avisar por WhatsApp</a>}</div>}
    {ver && recibo?.pago && <DialogoRecibo pago={recibo.pago} telefono={recibo.tel} nota={recibo.nota} cerrar={() => setVer(false)} />}
    <form key={vuelta} onSubmit={vender} className="max-w-3xl space-y-7 rounded-lg bg-white p-5 sm:p-7">
      <div><Campo etiqueta="Números" ayuda="Escribe uno o varios separados por espacio."><input className="campo num !text-3xl" inputMode="text" required value={texto} onChange={e => setTexto(e.target.value.replace(/[^\d\s,]/g, ''))} /></Campo>
        <div className="mt-2 flex flex-wrap items-center gap-4"><button type="button" className="btn btn-linea btn-chico" onClick={azar} disabled={!tomados.data}><Shuffle className="size-4" />Agregar al azar</button><p role="alert" className="font-semibold text-freno">{malos.length > 0 && `No disponible: ${malos.map(n => placa(n, rifa.total)).join(', ')}`}</p></div></div>
      {cliente ? <div className="flex items-center justify-between gap-4 rounded-md bg-niebla p-4"><p><b>{cliente.nombre}</b><br />{cliente.telefono} {cliente.cedula}</p><button type="button" className="btn btn-linea btn-chico" onClick={() => setCliente(null)}>Cambiar</button></div> :
        <div className="grid gap-4 sm:grid-cols-3"><div className="relative sm:col-span-3"><Campo etiqueta="Cliente" ayuda="Si ya existe, aparecerá para elegirlo."><input className="campo" value={nombre} onChange={e => setNombre(e.target.value)} required minLength={2} maxLength={80} autoComplete="off" /></Campo>
          {sugeridos.length > 0 && <ul className="mt-2 divide-y rounded-md border-2 border-asfalto">{sugeridos.map(c => <li key={c.id}><button type="button" className="min-h-11 w-full px-4 py-2 text-left hover:bg-senal" onClick={() => setCliente(c)}><b>{c.nombre}</b> {c.telefono} {c.cedula}</button></li>)}</ul>}</div>
          <Campo etiqueta="Teléfono"><input className="campo" name="telefono" type="tel" /></Campo><Campo etiqueta="Cédula"><input className="campo" name="cedula" /></Campo></div>}
      <fieldset><legend className="mb-2 font-semibold">Pago</legend><div className="flex flex-wrap gap-2">{([['todo', `Todo ${dinero(total)}`], ['abono', 'Un abono'], ['nada', 'Solo apartar']] as const).map(([k, t]) => <button type="button" key={k} aria-pressed={pago === k} onClick={() => setPago(k)} className={`btn btn-chico ${pago === k ? 'btn-negro' : 'btn-linea'}`}>{t}</button>)}</div>
        {pago !== 'nada' ? <div className="mt-4 grid gap-4 sm:grid-cols-3">{pago === 'abono' && <Campo etiqueta="Monto ($)"><input className="campo" type="number" min="0.01" step="0.01" max={total || undefined} required value={abono} onChange={e => setAbono(e.target.value)} /></Campo>}
          <Campo etiqueta="Método"><select className="campo" name="metodo" key={metodos.data ? 1 : 0} defaultValue="Efectivo">{[...new Set(['Efectivo', ...(metodos.data ?? []).map(m => m.nombre)])].map(m => <option key={m}>{m}</option>)}</select></Campo><Campo etiqueta="Referencia"><input className="campo" name="ref" /></Campo></div>
          : <p className="mt-3 text-gris">Se guarda {rifa.horas_apartado} horas. Si no abona, vuelve a la venta.</p>}</fieldset>
      <button className="btn btn-negro w-full" disabled={ocupado || !nums.length || malos.length > 0}>{pago === 'nada' ? 'Apartar' : `Vender y registrar ${dinero(monto)}`}</button></form></>
}
