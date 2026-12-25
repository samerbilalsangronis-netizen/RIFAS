import { useState } from 'react'
import { DatabaseBackup } from 'lucide-react'
import { Link } from 'react-router'
import { descargarCopia } from '../lib/copia'
import { useAccion, useRpc } from '../lib/hooks'
import { fecha } from '../lib/util'

interface Ultima { datos: string | null; completa: string | null }
const vieja = (s: string | null) => !s || Date.now() - +new Date(s) > 864e5

export function AvisoCopia() {
  const { data: u } = useRpc<Ultima>('admin_ultima_copia', {}, 60000)
  if (!u || !vieja(u.datos)) return null
  return <Link to="/panel/reportes" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-asfalto bg-white p-5"><span className="text-lg font-semibold">{u.datos ? `La última copia de respaldo es del ${fecha(u.datos)}` : 'Todavía no has descargado ninguna copia de respaldo'}</span><span className="btn btn-linea">Hacer una copia</span></Link>
}

export function Copia() {
  const { data: u, recargar } = useRpc<Ultima>('admin_ultima_copia'); const { ocupado, correr } = useAccion(); const [va, setVa] = useState('')
  const hacer = async (fotos: boolean) => {
    setVa('Preparando la copia…')
    await correr(() => descargarCopia(fotos, (h, t) => t && setVa(`Comprobantes: ${h} de ${t}`)), 'Copia descargada. Guárdala fuera de este equipo.')
    setVa(''); void recargar()
  }
  return <section className="no-print mb-6 rounded-lg bg-white p-5 sm:p-7"><h2 className="num text-2xl">Copia de respaldo</h2>
    <p className="mt-1 max-w-[65ch]">Un solo archivo con los clientes, números, pagos y comprobantes de todas las rifas. Descárgala cada día y guárdala en un lugar privado: trae datos personales.</p>
    <div className="mt-4 flex flex-wrap gap-3"><button className="btn btn-negro" disabled={ocupado} onClick={() => hacer(true)}><DatabaseBackup className="size-5" />Descargar copia completa</button>
      <button className="btn btn-linea" disabled={ocupado} onClick={() => hacer(false)}>Solo datos, sin fotos</button></div>
    <p className="mt-3 text-[15px] text-gris" aria-live="polite">{va || (u && (u.datos ? `Última copia: ${fecha(u.datos)}. ${u.completa ? `Última completa: ${fecha(u.completa)}.` : 'Aún no hay ninguna con las fotos.'}` : 'Aún no se ha descargado ninguna copia.'))}</p></section>
}
