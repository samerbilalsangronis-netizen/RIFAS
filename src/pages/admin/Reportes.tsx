import { Copy, Download, Printer } from 'lucide-react'
import { Copia } from '../../components/Copia'
import { rpc } from '../../lib/api'
import { useAccion } from '../../lib/hooks'
import type { Boleto, Cliente, Pago } from '../../lib/tipos'
import { bajarCsv, dinero, fecha, placa } from '../../lib/util'
import type { Seccion } from './Panel'

function Barras({ titulo, filas }: { titulo: string; filas: { n: string; v: number; extra?: string }[] }) {
  const max = Math.max(1, ...filas.map(f => f.v))
  return <section className="rounded-lg bg-white p-5 sm:p-7"><h2 className="num mb-4 text-2xl">{titulo}</h2>{filas.length ? <ul className="space-y-3">{filas.map(f => <li key={f.n}><p className="flex justify-between gap-4"><span>{f.n}{f.extra && <span className="text-gris"> · {f.extra}</span>}</span><b className="num text-lg">{dinero(f.v)}</b></p><div className="mt-1 h-2.5 rounded-sm bg-via" style={{ width: `${f.v / max * 100}%` }} /></li>)}</ul> : <p className="text-gris">Aún no hay pagos aprobados.</p>}</section>
}

export function Reportes({ rifa, resumen: r }: Seccion) {
  const { ocupado, correr } = useAccion(); const p = { p_rifa: rifa.id }; const N = (n: number) => placa(n, rifa.total)
  const libres = async () => { const t = new Set((await rpc<Boleto[]>('admin_boletos', p)).map(b => b.numero)); return Array.from({ length: rifa.total }, (_, i) => i).filter(i => !t.has(i)).map(N) }
  const boletos = async () => bajarCsv('numeros', [['Número', 'Estado', 'Cliente', 'Teléfono', 'Cédula', 'Precio', 'Abonado', 'Debe', 'Origen', 'Fecha'], ...(await rpc<Boleto[]>('admin_boletos', p)).map(b => [N(b.numero), b.abonado >= b.precio ? 'Pagado' : b.abonado > 0 ? 'Abonado' : 'Apartado', b.nombre, b.telefono, b.cedula, b.precio, b.abonado, +(b.precio - b.abonado).toFixed(2), b.origen, fecha(b.creado)])])
  const pagos = async () => bajarCsv('pagos', [['Fecha', 'Cliente', 'Teléfono', 'Monto', 'Método', 'Referencia', 'Estado', 'Motivo', 'Números', 'Origen'], ...(await rpc<Pago[]>('admin_pagos', p)).map(x => [fecha(x.creado), x.nombre, x.telefono, x.monto, x.metodo, x.referencia, x.estado, x.motivo, (x.numeros ?? []).map(N).join(' '), x.origen])])
  const clientes = async () => bajarCsv('clientes', [['Cliente', 'Teléfono', 'Cédula', 'Correo', 'Números', 'Pagado', 'Debe'], ...(await rpc<Cliente[]>('admin_clientes', p)).map(c => [c.nombre, c.telefono, c.cedula, c.correo, c.boletos, c.abonado, c.debe])])
  return <><h1 className="titular mb-6 text-6xl">Reportes</h1>
    <p className="mb-6 text-lg">{rifa.titulo}, al {fecha(new Date().toISOString())}: <b>{dinero(r.cobrado)}</b> cobrado, <b>{dinero(r.por_cobrar)}</b> por cobrar, <b>{r.total - r.disponibles}</b> números tomados y <b>{r.disponibles}</b> libres.</p>
    <div className="no-print mb-8 flex flex-wrap gap-3">{([['Números vendidos', boletos], ['Pagos', pagos], ['Clientes', clientes]] as const).map(([t, f]) => <button key={t} className="btn btn-negro btn-chico" disabled={ocupado} onClick={() => correr(f)}><Download className="size-4" />{t} (Excel)</button>)}
      <button className="btn btn-linea btn-chico" disabled={ocupado} onClick={() => correr(async () => navigator.clipboard.writeText(`Números disponibles de ${rifa.titulo}:\n${(await libres()).join(' ')}`), 'Lista de disponibles copiada. Pégala en WhatsApp.')}><Copy className="size-4" />Copiar disponibles</button><button className="btn btn-linea btn-chico" onClick={() => print()}><Printer className="size-4" />Imprimir</button></div>
    <Copia />
    <div className="grid items-start gap-6 xl:grid-cols-2"><Barras titulo="Cobrado por método" filas={r.por_metodo.map(m => ({ n: m.metodo, v: m.monto, extra: m.pagos === 1 ? '1 pago' : `${m.pagos} pagos` }))} /><Barras titulo="Cobrado por día" filas={r.por_dia.map(d => ({ n: fecha(d.dia + 'T12:00:00', false), v: d.monto }))} /></div></>
}
