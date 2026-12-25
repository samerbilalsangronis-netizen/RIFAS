import { Link } from 'react-router'
import { AvisoCopia } from '../../components/Copia'
import type { Evento } from '../../lib/tipos'
import { dinero, fecha } from '../../lib/util'
import type { Seccion } from './Panel'

export function Inicio({ rifa, resumen: r, eventos }: Seccion & { eventos: Evento[] }) {
  const tramos = [['Pagados', r.pagados, 'bg-via'], ['Abonados', r.abonados, 'bg-senal'], ['Apartados', r.apartados, 'bg-[#626a70]'], ['Libres', r.disponibles, 'bg-[#e1e5e8]']] as const
  return <>
    <h1 className="titular text-6xl">{rifa.titulo}</h1>
    {r.pagos_pendientes > 0 && <Link to="/panel/pagos" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-senal p-5"><span className="text-lg font-semibold">{r.pagos_pendientes === 1 ? 'Hay 1 pago' : `Hay ${r.pagos_pendientes} pagos`} por revisar: {dinero(r.en_revision)}</span><span className="btn btn-negro">Revisar pagos</span></Link>}
    {r.cobrado > 0 && <AvisoCopia />}
    <section className="mt-6 rounded-lg bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-6"><p><span className="num block text-7xl leading-none">{dinero(r.cobrado)}</span><span className="text-gris">cobrado de {dinero(rifa.total * rifa.precio)}</span></p>
        <p className="sm:text-right"><span className="num block text-4xl leading-none">{dinero(r.por_cobrar)}</span><span className="text-gris">por cobrar de números tomados</span></p></div>
      <div className="mt-7 flex h-9 gap-0.5 overflow-hidden rounded-md" aria-hidden>{tramos.map(([n, v, c]) => v > 0 && <div key={n} className={c} style={{ flex: v }} />)}</div>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">{tramos.map(([n, v, c]) => <div key={n}><dt className="flex items-center gap-2"><span className={`size-3.5 rounded-sm ${c}`} />{n}</dt><dd className="num text-4xl leading-tight">{v}</dd></div>)}</dl></section>
    <section className="mt-6 rounded-lg bg-white p-5 sm:p-7"><h2 className="num mb-2 text-2xl">Últimos movimientos</h2>
      {eventos.length ? <ul className="divide-y divide-[#dfe3e6]">{eventos.slice(0, 12).map(e => <li key={e.id} className="flex flex-wrap justify-between gap-x-6 py-2.5"><span>{e.texto}</span><span className="text-[15px] text-gris">{fecha(e.creado)}</span></li>)}</ul> : <p className="text-gris">Aquí verás cada apartado, pago y venta.</p>}</section></>
}
