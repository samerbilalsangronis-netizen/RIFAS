import { useState, type FormEvent } from 'react'
import { api, esDemo } from '../lib/api'
import { useSesion } from '../lib/hooks'
import { mensaje } from '../lib/util'
import { Campo, Dialogo } from './ui'

export function Acceso({ registro: inicial }: { registro: boolean }) {
  const { cerrarAcceso } = useSesion()
  const [modo, setModo] = useState<'entrar' | 'registro' | 'clave'>(inicial ? 'registro' : 'entrar')
  const [error, setError] = useState(''); const [info, setInfo] = useState(''); const [ocupado, setOcupado] = useState(false)
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setError(''); setOcupado(true)
    try {
      const a = await api
      if (modo === 'entrar') await a.entrar(f.correo.trim(), f.clave)
      else if (modo === 'clave') { await a.recuperar(f.correo.trim()); setInfo('Te enviamos un enlace para cambiar la clave. Revisa tu correo.') }
      else if (!await a.registrar({ correo: f.correo.trim(), clave: f.clave, nombre: f.nombre.trim(), telefono: f.telefono.trim(), cedula: f.cedula.trim() }))
        setInfo('Cuenta creada. Te enviamos un correo: ábrelo para confirmarla y luego inicia sesión.')
    } catch (x) { setError(mensaje(x)) } finally { setOcupado(false) }
  }
  const cambiar = (m: typeof modo) => { setModo(m); setError(''); setInfo('') }
  return <Dialogo titulo={modo === 'entrar' ? 'Inicia sesión' : modo === 'registro' ? 'Crea tu cuenta' : 'Recupera tu clave'} cerrar={cerrarAcceso}>
    {info ? <div className="space-y-5"><p role="status">{info}</p><button className="btn btn-negro w-full" onClick={() => cambiar('entrar')}>Iniciar sesión</button></div> :
    <form onSubmit={enviar} className="space-y-4">
      {modo === 'registro' && <>
        <Campo etiqueta="Nombre y apellido"><input className="campo" name="nombre" autoComplete="name" required minLength={2} maxLength={80} /></Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="WhatsApp"><input className="campo" name="telefono" type="tel" autoComplete="tel" placeholder="0414 000 0000" required minLength={10} maxLength={20} /></Campo>
          <Campo etiqueta="Cédula"><input className="campo" name="cedula" placeholder="V-12345678" required minLength={5} maxLength={15} /></Campo>
        </div></>}
      <Campo etiqueta="Correo"><input className="campo" name="correo" type="email" autoComplete="email" required /></Campo>
      {modo !== 'clave' && <Campo etiqueta="Clave" ayuda={modo === 'registro' ? 'Mínimo 8 caracteres.' : undefined}>
        <input className="campo" name="clave" type="password" autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} required minLength={modo === 'registro' ? 8 : 1} /></Campo>}
      {error && <p role="alert" className="font-semibold text-freno">{error}</p>}
      <button className="btn btn-negro w-full" disabled={ocupado}>{ocupado ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : modo === 'registro' ? 'Crear cuenta' : 'Enviar enlace'}</button>
      <div className="flex flex-wrap justify-between gap-x-4">
        <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => cambiar(modo === 'entrar' ? 'registro' : 'entrar')}>{modo === 'entrar' ? 'No tengo cuenta' : 'Ya tengo cuenta'}</button>
        {modo === 'entrar' && <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => cambiar('clave')}>Olvidé mi clave</button>}
      </div>
      {esDemo && modo === 'entrar' && <p className="rounded-md bg-niebla p-3 text-[15px]">Para probar: <b>cliente@demo.com</b> o <b>admin@demo.com</b>, clave <b>demo1234</b>.</p>}
    </form>}
  </Dialogo>
}
