import type { PGlite } from '@electric-sql/pglite'

/** Llama una función SQL con parámetros por nombre, como lo hace Supabase, y con sus mismos permisos. */
export async function llamar<T>(db: PGlite, uid: string | null, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!/^[a-z_]+$/.test(fn)) throw new Error('Función inválida')
  const claves = Object.keys(args).filter(k => /^[a-z_]+$/.test(k))
  const lista = claves.map((k, i) => `${k} => $${i + 1}`).join(', ')
  return db.transaction(async tx => {
    await tx.query(`select set_config('demo.uid', $1, true)`, [uid ?? ''])
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`)
    const r = await tx.query<{ r: T }>(`select public.${fn}(${lista}) r`, claves.map(k => args[k]))
    return r.rows[0].r
  }) as Promise<T>
}
