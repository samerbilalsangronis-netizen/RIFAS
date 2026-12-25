import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../lib/api'
import { useAccion } from '../lib/hooks'
import { Cabecera } from '../components/Marco'
import { Campo } from '../components/ui'

export default function Clave() {
  const { ocupado, correr } = useAccion(); const ir = useNavigate()
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const clave = String(new FormData(e.currentTarget).get('clave'))
    if (await correr(async () => (await api).cambiarClave(clave), 'Clave cambiada.')) ir('/mis-boletos')
  }
  return <><Cabecera /><main className="mx-auto max-w-md px-4 py-20"><h1 className="titular mb-6 text-5xl">Cambia tu clave</h1>
    <form onSubmit={enviar} className="space-y-4"><Campo etiqueta="Clave nueva" ayuda="Mínimo 8 caracteres."><input className="campo" type="password" name="clave" autoComplete="new-password" minLength={8} required /></Campo>
      <button className="btn btn-negro w-full" disabled={ocupado}>Guardar clave</button></form></main></>
}
