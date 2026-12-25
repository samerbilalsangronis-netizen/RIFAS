import { useState } from 'react'
import { useRpc } from '../../lib/hooks'
import type { Cliente } from '../../lib/tipos'
import { dinero, whatsapp } from '../../lib/util'
import { Cargando } from '../../components/ui'
import type { Seccion } from './Panel'

export function Clientes({ rifa }: Seccion) {
  const { data, error } = useRpc<Cliente[]>('admin_clientes', { p_rifa: rifa.id }, 30000); const [q, setQ] = useState(''); const [deben, setDeben] = useState(false)
  if (error) return <p role="alert" className="text-freno">{error}</p>
  if (!data) return <Cargando />
  const l = data.filter(c => (!deben || c.debe > 0) && `${c.nombre} ${c.telefono} ${c.cedula} ${c.correo}`.toLowerCase().includes(q.trim().toLowerCase()))
  return <><h1 className="titular mb-6 text-6xl">Clientes</h1>
    <div className="mb-5 flex flex-wrap items-center gap-5"><input className="campo sm:!w-80" type="search" aria-label="Buscar cliente" placeholder="Nombre, teléfono o cédula" value={q} onChange={e => setQ(e.target.value)} /><label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-asfalto" checked={deben} onChange={e => setDeben(e.target.checked)} />Solo los que deben</label></div>
    <div className="overflow-x-auto rounded-lg bg-white"><table className="w-full min-w-[640px] text-left"><thead className="border-b-2 border-asfalto"><tr>{['Cliente', 'Números', 'Pagado', 'Debe', ''].map((h, i) => <th key={i} className="px-5 py-3">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-[#dfe3e6]">{l.map(c => <tr key={c.id}><td className="px-5 py-3"><b>{c.nombre}</b><span className="block text-[15px] text-gris">{[c.telefono, c.cedula, c.web ? 'Con cuenta' : 'Atendido en panel'].filter(Boolean).join(' · ')}</span></td><td className="num px-5 text-xl">{c.boletos}</td><td className="num px-5 text-xl">{dinero(c.abonado)}</td><td className={`num px-5 text-xl ${c.debe > 0 ? 'text-freno' : ''}`}>{dinero(c.debe)}</td><td className="px-5 text-right">{c.telefono && <a className="inline-flex min-h-11 items-center font-semibold underline" target="_blank" rel="noreferrer" href={whatsapp(c.telefono, c.debe > 0 ? `Hola ${c.nombre}, te recuerdo que te falta por pagar ${dinero(c.debe)} de tus números en ${rifa.titulo}.` : `Hola ${c.nombre}`)}>{c.debe > 0 ? 'Cobrar por WhatsApp' : 'WhatsApp'}</a>}</td></tr>)}</tbody></table>{!l.length && <p className="p-8 text-center text-gris">No hay clientes que coincidan.</p>}</div></>
}
