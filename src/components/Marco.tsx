import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { MARCA } from '../config'
import { useSesion } from '../lib/hooks'

export const Marca = () => <span className="flex items-center gap-2"><svg viewBox="0 0 64 64" className="size-9" aria-hidden><rect width="64" height="64" rx="8" fill="#fc0" /><path d="M14 10h16l20 22-20 22H14l20-22z" fill="#16181a" /></svg>
  <span className="titular text-2xl">{MARCA}</span></span>

export function Cabecera({ sobre = false, oculta = false }: { sobre?: boolean; oculta?: boolean }) {
  const { listo, perfil, uid, pedirAcceso, salir } = useSesion()
  return <header className={`no-print z-30 text-white transition-opacity duration-500 ${sobre ? 'absolute inset-x-0 top-0' : 'bg-asfalto'} ${oculta ? 'pointer-events-none opacity-0' : ''}`}>
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
      <Link to="/" aria-label="Inicio"><Marca /></Link>
      <nav className="flex items-center gap-1 sm:gap-3">
        {!listo ? null : uid ? <>
          {perfil?.es_admin && <Link to="/panel" className="btn btn-senal btn-chico">Panel</Link>}
          <Link to="/mis-boletos" className="btn btn-chico">Mis números</Link>
          <button onClick={() => salir()} className="btn btn-chico max-sm:px-2">Salir</button>
        </> : <>
          <button onClick={() => pedirAcceso()} className="btn btn-chico">Entrar</button>
          <button onClick={() => pedirAcceso(undefined, true)} className="btn btn-senal btn-chico max-[400px]:hidden">Crear cuenta</button>
        </>}
      </nav>
    </div>
  </header>
}
export function Pie({ children }: { children?: ReactNode }) {
  return <footer className="no-print bg-asfalto text-white"><div className="curvas h-5" />
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-10 sm:px-8"><Marca />{children}</div></footer>
}
