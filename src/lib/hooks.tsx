import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, rpc } from './api'
import type { Perfil } from './tipos'
import { mensaje } from './util'

/** Lee una función de la base y la refresca cada `ms` mientras la pestaña esté visible. */
export function useRpc<T>(fn: string | null, args: Record<string, unknown> = {}, ms = 0) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const clave = JSON.stringify([fn, args])
  const turno = useRef(0)
  const recargar = useCallback(async () => {
    const [f, a] = JSON.parse(clave) as [string | null, Record<string, unknown>]
    if (!f) return
    const t = ++turno.current
    try { const d = await rpc<T>(f, a); if (t === turno.current) { setData(d); setError('') } }
    catch (e) { if (t === turno.current) setError(mensaje(e)) }
  }, [clave])
  useEffect(() => {
    setData(undefined); setError(''); void recargar()
    const volver = () => { if (!document.hidden) void recargar() }
    document.addEventListener('visibilitychange', volver)
    const i = ms ? setInterval(volver, ms) : 0
    return () => { turno.current++; clearInterval(i); document.removeEventListener('visibilitychange', volver) }
  }, [recargar, ms])
  return { data, error, recargar }
}

interface Sesion { listo: boolean; uid: string | null; perfil: Perfil | null; refrescar(): Promise<void>; salir(): Promise<void>
  /** Abre el acceso y ejecuta `luego` cuando la persona entra. */
  pedirAcceso(luego?: () => void, registro?: boolean): void
  acceso: { registro: boolean } | null; cerrarAcceso(): void }
const Ctx = createContext<Sesion>(null!)
export const useSesion = () => useContext(Ctx)

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [listo, setListo] = useState(false)
  const [acceso, setAcceso] = useState<{ registro: boolean } | null>(null)
  const luego = useRef<(() => void) | undefined>(undefined)

  const cargar = useCallback(async (u: string | null) => {
    setUid(u)
    try { setPerfil(u ? await rpc<Perfil | null>('mi_perfil') : null) } catch { setPerfil(null) }
    setListo(true)
    if (u) { setAcceso(null); const f = luego.current; luego.current = undefined; f?.() }
  }, [])
  useEffect(() => {
    let baja = () => {}, vivo = true
    void api.then(async a => {
      if (!vivo) return
      let previo = await a.usuario()
      baja = a.alCambiarSesion(u => { if (u !== previo) { previo = u; void cargar(u) } })
      void cargar(previo)
    }).catch(() => setListo(true))
    return () => { vivo = false; baja() }
  }, [cargar])

  return <Ctx.Provider value={{ listo, uid, perfil, acceso, refrescar: () => cargar(uid), salir: async () => (await api).salir(),
    pedirAcceso(f, registro = false) { luego.current = f; setAcceso({ registro }) }, cerrarAcceso() { luego.current = undefined; setAcceso(null) } }}>{children}</Ctx.Provider>
}

type Tono = 'bien' | 'mal'
const CtxAviso = createContext<(texto: string, tono?: Tono) => void>(() => {})
export const useAviso = () => useContext(CtxAviso)
export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, set] = useState<{ id: number; texto: string; tono: Tono }[]>([])
  const n = useRef(0)
  const avisar = useCallback((texto: string, tono: Tono = 'bien') => {
    const id = ++n.current
    set(a => [...a.slice(-2), { id, texto, tono }])
    setTimeout(() => set(a => a.filter(x => x.id !== id)), 6000)
  }, [])
  return <CtxAviso.Provider value={avisar}>{children}
    <div aria-live="assertive" className="no-print pointer-events-none fixed inset-x-3 top-3 z-[90] flex flex-col items-center gap-2">
      {avisos.map(a => <p key={a.id} className={`max-w-md rounded-md px-4 py-3 font-semibold text-white shadow-lg ${a.tono === 'mal' ? 'bg-freno' : 'bg-via'}`}>{a.texto}</p>)}
    </div></CtxAviso.Provider>
}

/** Ejecuta una acción con estado de carga y aviso de error. */
export function useAccion() {
  const avisar = useAviso(); const [ocupado, set] = useState(false); const en = useRef(false)
  const correr = async (f: () => Promise<unknown>, exito?: string) => {
    if (en.current) return false
    en.current = true; set(true)
    try { await f(); if (exito) avisar(exito); return true } catch (e) { avisar(mensaje(e), 'mal'); return false } finally { en.current = false; set(false) }
  }
  return { ocupado, correr }
}
