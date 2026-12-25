import { PGlite } from '@electric-sql/pglite'
import base from './demo-auth.sql?raw'
import datos from './demo-datos.sql?raw'
import esquema from '../../supabase/migrations/0001_rifas.sql?raw'
import copias from '../../supabase/migrations/0003_copias.sql?raw'
import permiso from '../../supabase/migrations/0004_permiso.sql?raw'
import { llamar } from './motor'
import type { Api } from './api'

const BASE = 'rifa-demo-7'

/** Algunos navegadores ni abren ni rechazan el almacenamiento; sin este límite la página se quedaría cargando para siempre. */
const puedeGuardar = () => new Promise<boolean>(ok => {
  setTimeout(ok, 2500, false)
  try {
    const p = indexedDB.open('rifa-prueba')
    p.onerror = () => ok(false)
    p.onsuccess = () => { p.result.close(); ok(true); for (let i = 1; i < 7; i++) indexedDB.deleteDatabase('/pglite/rifa-demo-' + i) }
  } catch { ok(false) }
})

/** En la vista previa la base viaja comprimida dentro del código. */
async function piezas() {
  const m = await import('virtual:pglite')
  const abrir = (s: string) => new Response(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')))
  const [fsBundle, pgliteWasmModule] = await Promise.all([abrir(m.datos).blob(), abrir(m.wasm).arrayBuffer().then(b => WebAssembly.compile(b))])
  return { fsBundle, pgliteWasmModule }
}

export async function crearDemo(): Promise<Api> {
  const opciones = import.meta.env.MODE === 'previa' ? await piezas() : {}
  // Hay navegadores que no dejan guardar datos (modo incógnito, vista previa): ahí la demo vive en memoria.
  const db = await puedeGuardar() ? await PGlite.create('idb://' + BASE, opciones).catch(() => PGlite.create(opciones)) : await PGlite.create(opciones)
  const listo = await db.query<{ ok: boolean }>(`select to_regclass('public.rifas') is not null ok`)
  if (!listo.rows[0].ok) await db.transaction(async tx => { await tx.exec(base); await tx.exec(esquema); await tx.exec(copias); await tx.exec(permiso); await tx.exec(datos) })

  let uid = localStorage.getItem('demo-uid')
  // La sesión guardada puede ser de una base que ya no existe.
  if (uid && !(await db.query('select 1 from auth.users where id::text = $1', [uid])).rows.length) { uid = null; localStorage.removeItem('demo-uid') }
  const oyentes = new Set<(u: string | null) => void>()
  const poner = (u: string | null) => {
    uid = u
    if (u) localStorage.setItem('demo-uid', u); else localStorage.removeItem('demo-uid')
    oyentes.forEach(f => f(u))
  }
  const verArchivo = async (ruta: string) => (await db.query<{ datos: string }>('select datos from auth.archivos where ruta = $1', [ruta])).rows[0]?.datos ?? ''
  return {
    demo: true,
    rpc: (fn, args) => llamar(db, uid, fn, args),
    async usuario() { return uid },
    alCambiarSesion(cb) { oyentes.add(cb); return () => oyentes.delete(cb) },
    async entrar(correo, clave) {
      const r = await db.query<{ id: string }>('select id from auth.users where email = $1 and clave = $2', [correo.toLowerCase(), clave])
      if (!r.rows[0]) throw new Error('El correo o la clave no coinciden.')
      poner(r.rows[0].id)
    },
    async registrar({ correo, clave, ...meta }) {
      const ya = await db.query('select 1 from auth.users where email = $1', [correo.toLowerCase()])
      if (ya.rows.length) throw new Error('Ese correo ya tiene cuenta. Inicia sesión.')
      const r = await db.query<{ id: string }>('insert into auth.users (email, clave, raw_user_meta_data) values ($1, $2, $3) returning id', [correo.toLowerCase(), clave, meta])
      poner(r.rows[0].id)
      return true
    },
    async salir() { poner(null) },
    async recuperar() { throw new Error('En modo demo no se envían correos.') },
    async cambiarClave(clave) { await db.query('update auth.users set clave = $1 where id = $2', [clave, uid]) },
    async subir(archivo) {
      const datos = await new Promise<string>((ok, mal) => {
        const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = () => mal(new Error('No se pudo leer el archivo.')); f.readAsDataURL(archivo)
      })
      const ruta = `${uid}/${crypto.randomUUID()}`
      await db.query('insert into auth.archivos values ($1, $2)', [ruta, datos])
      return ruta
    },
    verArchivo,
    async bajarArchivo(ruta) {
      const [, tipo, b64, datos] = /^data:([^;,]+)[^,]*?(;base64)?,(.*)$/s.exec(await verArchivo(ruta)) ?? []
      if (!tipo) throw new Error('No se encontró el archivo.')
      return new Blob([b64 ? Uint8Array.from(atob(datos), c => c.charCodeAt(0)) : decodeURIComponent(datos)], { type: tipo })
    },
  }
}
