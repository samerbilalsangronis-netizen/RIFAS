import type { SupabaseClient } from '@supabase/supabase-js'

/** Toda la app habla con la base por aquí. Con llaves de Supabase usa el proyecto real;
 *  sin ellas corre el mismo SQL dentro del navegador (modo demo). */
export interface Registro { nombre: string; telefono: string; cedula: string; correo: string; clave: string }
export interface Api {
  demo: boolean
  rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T>
  usuario(): Promise<string | null>
  alCambiarSesion(cb: (uid: string | null) => void): () => void
  entrar(correo: string, clave: string): Promise<void>
  /** false = falta confirmar el correo */
  registrar(r: Registro): Promise<boolean>
  salir(): Promise<void>
  recuperar(correo: string): Promise<void>
  cambiarClave(clave: string): Promise<void>
  subir(archivo: Blob): Promise<string>
  verArchivo(ruta: string): Promise<string>
  bajarArchivo(ruta: string): Promise<Blob>
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const esDemo = !(url && key)

const traducir = (m: string) =>
  /invalid login/i.test(m) ? 'El correo o la clave no coinciden.'
  : /already registered/i.test(m) ? 'Ese correo ya tiene cuenta. Inicia sesión.'
  : /not confirmed/i.test(m) ? 'Confirma tu correo primero: te enviamos un enlace.'
  : /password.*(6|short|weak)/i.test(m) ? 'La clave es muy débil. Usa al menos 8 caracteres.'
  : /rate limit|security purposes/i.test(m) ? 'Demasiados intentos. Espera un minuto.'
  : /fetch|network/i.test(m) ? 'Sin conexión. Revisa tu internet e intenta otra vez.'
  : m
const fallo = (e: { message: string } | null) => { if (e) throw new Error(traducir(e.message)) }

function real(sb: SupabaseClient): Api {
  return {
    demo: false,
    async rpc(fn, args) { const { data, error } = await sb.rpc(fn, args); fallo(error); return data },
    async usuario() { return (await sb.auth.getSession()).data.session?.user.id ?? null },
    alCambiarSesion(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, s) => { setTimeout(() => cb(s?.user.id ?? null), 0) })
      return () => data.subscription.unsubscribe()
    },
    async entrar(email, password) { fallo((await sb.auth.signInWithPassword({ email, password })).error) },
    async registrar({ correo, clave, ...data }) {
      const r = await sb.auth.signUp({ email: correo, password: clave, options: { data, emailRedirectTo: location.origin + '/mis-boletos' } })
      fallo(r.error)
      if (r.data.user && r.data.user.identities?.length === 0) throw new Error('Ese correo ya tiene cuenta. Inicia sesión.')
      return !!r.data.session
    },
    async salir() { await sb.auth.signOut() },
    async recuperar(correo) { fallo((await sb.auth.resetPasswordForEmail(correo, { redirectTo: location.origin + '/clave' })).error) },
    async cambiarClave(password) { fallo((await sb.auth.updateUser({ password })).error) },
    async subir(archivo) {
      const uid = (await sb.auth.getSession()).data.session?.user.id
      const ruta = `${uid}/${crypto.randomUUID()}`
      fallo((await sb.storage.from('comprobantes').upload(ruta, archivo, { contentType: archivo.type })).error)
      return ruta
    },
    async verArchivo(ruta) {
      const { data, error } = await sb.storage.from('comprobantes').createSignedUrl(ruta, 600)
      fallo(error); return data!.signedUrl
    },
    async bajarArchivo(ruta) {
      const { data, error } = await sb.storage.from('comprobantes').download(ruta)
      fallo(error); return data!
    },
  }
}

export const api: Promise<Api> = esDemo
  ? import('./demo').then(m => m.crearDemo())
  : import('@supabase/supabase-js').then(m => real(m.createClient(url!, key!)))

/** La demo tarda en armar su base: mientras tanto la portada muestra los datos iniciales, y al terminar todo se vuelve a leer. */
let preparando = esDemo
if (esDemo) void api.then(() => { preparando = false; document.dispatchEvent(new Event('visibilitychange')) }, () => { preparando = false })

export const rpc = async <T,>(fn: string, args?: Record<string, unknown>) => {
  if (preparando && (fn === 'rifa_actual' || fn === 'numeros_tomados')) return (await import('./demo-portada.json')).default[fn] as T
  return (await api).rpc<T>(fn, args)
}
