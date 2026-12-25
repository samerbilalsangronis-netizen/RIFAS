import { useEffect, useState } from 'react'
import { Download, Share2 } from 'lucide-react'
import { useAccion, useRpc } from '../lib/hooks'
import type { DatosRecibo } from '../lib/tipos'
import { dibujarRecibo, enlaceRecibo, numeroRecibo, saldoRecibo } from '../lib/recibo'
import { dinero, mensaje, placa, whatsapp } from '../lib/util'
import { Cargando, Dialogo } from './ui'

/** El recibo como imagen, con sus botones. `telefono` y `nota` solo los pasa el panel, para escribirle al cliente. */
export function VerRecibo({ pago, telefono, nota }: { pago: string; telefono?: string; nota?: string }) {
  const { data: r, error } = useRpc<DatosRecibo | null>('recibo', { p_pago: pago })
  const [img, setImg] = useState<{ archivo: File; src: string } | null>(null); const [mal, setMal] = useState(''); const { correr } = useAccion()
  useEffect(() => {
    if (!r) return
    let vivo = true, src = ''
    dibujarRecibo(r).then(b => { if (!vivo) return
      src = URL.createObjectURL(b); setImg({ src, archivo: new File([b], `recibo-${numeroRecibo(r)}.png`, { type: 'image/png' }) }) }, e => vivo && setMal(mensaje(e)))
    return () => { vivo = false; if (src) URL.revokeObjectURL(src) }
  }, [r])
  if (error || mal) return <p role="alert" className="text-freno">{error || mal}</p>
  if (r === null) return <p role="alert">Este recibo no existe, o el pago todavía no está aprobado.</p>
  if (!r || !img) return <Cargando />
  const lista = r.numeros.map(n => placa(n.numero, r.total)).join(', '), saldo = saldoRecibo(r), enlace = enlaceRecibo(r.id)
  const texto = `Hola ${r.nombre}, recibimos tu pago de ${dinero(r.monto)} en ${r.rifa}. Recibo N.º ${numeroRecibo(r)}. ${r.numeros.length === 1 ? 'Tu número' : 'Tus números'}: ${lista}. ${saldo > 0 ? `${r.numeros.length === 1 ? 'Te falta por pagar' : 'Por estos números te falta'} ${dinero(saldo)}.` : 'Pagado completo.'}${nota ? ' ' + nota : ''}${enlace ? ` Míralo aquí: ${enlace}` : ''}`
  const compartir = () => correr(async () => { try { await navigator.share({ files: [img.archivo] }) } catch (e) { if ((e as Error).name !== 'AbortError') throw new Error('Este navegador no dejó compartirlo. Guarda la imagen y envíala.') } })
  return <>
    <img src={img.src} alt={`Recibo ${numeroRecibo(r)}: ${r.nombre} pagó ${dinero(r.monto)} por ${lista}. ${saldo > 0 ? `Falta ${dinero(saldo)}` : 'Pagado completo'}.`} className="mx-auto w-full max-w-md rounded-md border border-[#d5d9dc]" />
    <div className="mt-5 flex flex-wrap justify-center gap-3">
      {navigator.canShare?.({ files: [img.archivo] }) && <button className="btn btn-negro" onClick={compartir}><Share2 className="size-5" />Compartir</button>}
      <a className="btn btn-linea" href={img.src} download={img.archivo.name}><Download className="size-5" />Guardar</a>
      {telefono && <a className="btn btn-linea" target="_blank" rel="noreferrer" href={whatsapp(telefono, texto)}>Escribirle por WhatsApp</a>}
    </div>
    <p className="mt-3 text-center text-[15px] text-gris">En el teléfono también puedes dejar presionada la imagen para guardarla.</p></>
}

export function DialogoRecibo({ cerrar, ...p }: { pago: string; telefono?: string; nota?: string; cerrar(): void }) {
  return <Dialogo titulo="Recibo" cerrar={cerrar} ancho="min(34rem, calc(100vw - 1.5rem))"><VerRecibo {...p} /></Dialogo>
}
