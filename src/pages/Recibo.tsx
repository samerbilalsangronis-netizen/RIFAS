import { useParams } from 'react-router'
import { Cabecera } from '../components/Marco'
import { VerRecibo } from '../components/Recibo'

/** Página pública a la que lleva el QR: los datos salen de la base, no de la imagen. */
export default function Recibo() {
  const { id = '' } = useParams()
  const valido = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
  return <><Cabecera /><main className="mx-auto max-w-xl px-4 py-10 sm:py-14">
    <h1 className="titular text-6xl">Comprobar recibo</h1>
    <p className="mb-6 mt-3">Compara el recibo que te enviaron con el que aparece aquí. Este sale directo de los registros de la rifa.</p>
    {valido ? <VerRecibo pago={id} /> : <p role="alert">Esta dirección de recibo no es válida.</p>}</main></>
}
