import { readFileSync, writeFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeEach, expect, test } from 'vitest'
import { llamar } from '../src/lib/motor'

let db: PGlite, ana: string, beto: string, admin: string, rifa: string
const leer = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')
const usuario = async (correo: string, nombre: string) =>
  (await db.query<{ id: string }>(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [correo, { nombre }])).rows[0].id
const uno = async (n: number) => (await db.query<any>('select * from boletos where numero = $1', [n])).rows[0]
const pagar = (u: string, nums: number[], monto: number) => llamar<string>(db, u, 'reportar_pago',
  { p_rifa: rifa, p_numeros: nums, p_monto: monto, p_metodo: 'Zelle', p_referencia: '1', p_comprobante: `${u}/x` })
const revisar = (id: string, ok: boolean) => llamar(db, admin, 'admin_revisar_pago', { p_pago: id, p_aprobar: ok, p_motivo: ok ? '' : 'No llegó' })
const apartar = (u: string | null, nums: number[]) => llamar(db, u, 'apartar', { p_rifa: rifa, p_numeros: nums })
const vender = (u: string, nums: number[], monto: number) => llamar(db, u, 'admin_vender', { p_rifa: rifa, p_numeros: nums, p_cliente: null,
  p_nombre: 'Doña Carmen', p_telefono: '0414', p_cedula: '', p_monto: monto, p_metodo: 'Efectivo', p_referencia: '' })

beforeEach(async () => {
  db = await PGlite.create()
  await db.exec(leer('src/lib/demo-auth.sql')); await db.exec(leer('supabase/migrations/0001_rifas.sql')); await db.exec(leer('supabase/migrations/0003_copias.sql')); await db.exec(leer('supabase/migrations/0004_permiso.sql'))
  ana = await usuario('ana@x.com', 'Ana'); beto = await usuario('beto@x.com', 'Beto'); admin = await usuario('admin@x.com', 'Jefe')
  await db.query('insert into admins (user_id) values ($1)', [admin])
  rifa = await llamar(db, admin, 'admin_guardar_rifa', { p: { titulo: 'Carro', premio: 'Carro', total: 1000, precio: 10, abono_minimo: 2, horas_apartado: 24, max_por_cliente: 5, estado: 'activa' } })
}, 30000)

test('un número apartado no lo puede tomar nadie más, y es todo o nada', async () => {
  await apartar(ana, [976])
  await expect(apartar(beto, [975, 976])).rejects.toThrow('976')
  expect(await uno(975)).toBeUndefined()
  await expect(vender(admin, [976], 10)).rejects.toThrow('disponible')
  expect(await llamar(db, null, 'numeros_tomados', { p_rifa: rifa })).toEqual([[976, false, false]])
  expect(await llamar(db, ana, 'numeros_tomados', { p_rifa: rifa })).toEqual([[976, false, true]])
})
test('rangos, límite por persona y sesión obligatoria', async () => {
  await expect(apartar(ana, [1000])).rejects.toThrow('rango')
  await expect(apartar(ana, [1, 2, 3, 4, 5, 6])).rejects.toThrow('máximo')
  await expect(apartar(null, [1])).rejects.toThrow('permission denied')
  await apartar(ana, [0, 999])
})
test('abono: el admin aprueba y el número queda abonado, luego pagado', async () => {
  await apartar(ana, [976])
  await expect(pagar(ana, [976], 1)).rejects.toThrow('mínimo')
  const a = await pagar(ana, [976], 4)
  expect(await uno(976)).toMatchObject({ abonado: '0.00', vence: null })
  await expect(pagar(ana, [976], 7)).rejects.toThrow('supera')
  await revisar(a, true)
  expect((await uno(976)).abonado).toBe('4.00')
  await expect(revisar(a, true)).rejects.toThrow('ya fue revisado')
  await revisar(await pagar(ana, [976], 6), true)
  expect((await uno(976)).abonado).toBe('10.00')
  const ev = await llamar<any[]>(db, admin, 'admin_eventos', { p_rifa: rifa })
  expect(ev.filter(e => e.tipo === 'pago')).toHaveLength(2)
})
test('un pago cubre varios números en orden', async () => {
  await apartar(ana, [1, 2, 3])
  await revisar(await pagar(ana, [1, 2, 3], 25), true)
  expect([(await uno(1)).abonado, (await uno(2)).abonado, (await uno(3)).abonado]).toEqual(['10.00', '10.00', '5.00'])
})
test('rechazar devuelve el plazo y no suma dinero', async () => {
  await apartar(ana, [5])
  await revisar(await pagar(ana, [5], 10), false)
  const b = await uno(5)
  expect(b.abonado).toBe('0.00'); expect(b.vence.getTime()).toBeGreaterThan(Date.now())
  await pagar(ana, [5], 10)
})
test('los vencidos vuelven a la venta, salvo si hay pago', async () => {
  await apartar(ana, [7, 8])
  await pagar(ana, [8], 10)
  await db.exec(`update boletos set vence = now() - interval '1 minute' where vence is not null`)
  await apartar(beto, [7])
  await expect(apartar(beto, [8])).rejects.toThrow('disponible')
})
test('nadie paga, suelta ni usa comprobantes ajenos', async () => {
  await apartar(ana, [9])
  await expect(pagar(beto, [9], 10)).rejects.toThrow('nombre')
  await expect(llamar(db, beto, 'soltar', { p_rifa: rifa, p_numero: 9 })).rejects.toThrow('no es tuyo')
  await expect(llamar(db, ana, 'reportar_pago', { p_rifa: rifa, p_numeros: [9], p_monto: 10, p_metodo: 'Z', p_referencia: '', p_comprobante: `${beto}/x` })).rejects.toThrow('válido')
})
test('un cliente no puede usar nada del panel ni leer tablas', async () => {
  const fns = await db.query<{ f: string; a: string }>(`select proname f, pg_get_function_arguments(oid) a from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin%'`)
  expect(fns.rows.length).toBeGreaterThan(12)
  for (const { f, a } of fns.rows) {
    const args = Object.fromEntries(a.split(', ').filter(Boolean).map(x => [x.split(' ')[0], null]))
    await expect(llamar(db, ana, f, args), f).rejects.toThrow('Solo el administrador')
    await expect(llamar(db, null, f, args), f).rejects.toThrow('permission denied')
  }
  for (const t of ['clientes', 'pagos', 'boletos', 'eventos', 'admins', 'copias'])
    await expect(db.transaction(async tx => { await tx.exec('set local role authenticated'); await tx.query(`select * from public.${t}`) })).rejects.toThrow('permission denied')
  await expect(llamar(db, ana, 'liberar_vencidos', { p_rifa: rifa })).rejects.toThrow()
})
test('venta en panel, abono, liberar y cuentas', async () => {
  await vender(admin, [100, 101], 13)
  await llamar(db, admin, 'admin_abonar', { p_rifa: rifa, p_numero: 101, p_monto: 2, p_metodo: 'Efectivo', p_referencia: '' })
  await expect(llamar(db, admin, 'admin_abonar', { p_rifa: rifa, p_numero: 100, p_monto: 1, p_metodo: '', p_referencia: '' })).rejects.toThrow('supera')
  expect(await llamar(db, admin, 'admin_resumen', { p_rifa: rifa })).toMatchObject({ disponibles: 998, pagados: 1, abonados: 1, apartados: 0, cobrado: 15, por_cobrar: 5 })
  await llamar(db, admin, 'admin_liberar', { p_rifa: rifa, p_numero: 101 })
  expect(await uno(101)).toBeUndefined()
})
test('ganador: exige pagos resueltos y congela la rifa', async () => {
  await apartar(ana, [976, 5])
  const p = await pagar(ana, [976], 10)
  const g = () => llamar(db, admin, 'admin_ganador', { p_rifa: rifa, p_numero: 976 })
  await expect(g()).rejects.toThrow('por revisar')
  await revisar(p, true)
  expect(await g()).toMatchObject({ nombre: 'Ana', pagado: true })
  await expect(g()).rejects.toThrow('ya tiene ganador')
  await expect(apartar(beto, [1])).rejects.toThrow('no está a la venta')
  await expect(pagar(ana, [5], 10)).rejects.toThrow('no recibe pagos')
  await expect(llamar(db, admin, 'admin_liberar', { p_rifa: rifa, p_numero: 976 })).rejects.toThrow('sorteada')
})
test('recibos: solo de pagos aprobados, numerados, con el saldo de ese momento y sin datos privados', async () => {
  const ver = (id: string, u: string | null = null) => llamar<any>(db, u, 'recibo', { p_pago: id })
  await apartar(ana, [976])
  const a = await pagar(ana, [976], 4)
  expect(await ver(a)).toBeNull()
  await revisar(a, true)
  const b = await pagar(ana, [976], 6); await revisar(b, true)
  expect(await ver(a)).toMatchObject({ recibo: 1, monto: 4, nombre: 'Ana', numeros: [{ numero: 976, monto: 4, saldo: 6, vigente: true }] })
  expect(await ver(b, beto)).toMatchObject({ recibo: 2, monto: 6, numeros: [{ saldo: 0 }] })
  expect(Object.keys(await ver(a))).not.toEqual(expect.arrayContaining(['telefono']))
  expect(JSON.stringify(await ver(a))).not.toMatch(/telefono|cedula|referencia|correo/)
  const v = await vender(admin, [1, 2], 15) as string
  expect((await ver(v)).numeros.map((n: any) => n.saldo)).toEqual([0, 5])
  expect(await vender(admin, [3], 0)).toBeNull()
  await llamar(db, admin, 'admin_liberar', { p_rifa: rifa, p_numero: 976 })
  expect((await ver(a)).numeros[0]).toMatchObject({ vigente: false, saldo: null })
  await vender(admin, [976], 10)
  expect((await ver(a)).numeros[0].vigente).toBe(false)
  const r = await pagar(ana, [await apartar(ana, [50]).then(() => 50)], 10); await revisar(r, false)
  expect(await ver(r)).toBeNull()
})
test('el permiso solo aparece cuando el dueño lo escribe', async () => {
  const guardar = (extra: object) => llamar(db, admin, 'admin_guardar_rifa', { p: { id: rifa, titulo: 'Carro', premio: 'Carro', total: 1000, precio: 10, abono_minimo: 2, horas_apartado: 24, max_por_cliente: 5, estado: 'activa', ...extra } })
  const id = await vender(admin, [1], 10)
  expect(await llamar(db, null, 'rifa_actual')).toMatchObject({ permiso: '' })
  await guardar({ permiso: ' AB-1 ' })
  expect(await llamar(db, null, 'rifa_actual')).toMatchObject({ permiso: 'AB-1' })
  expect(await llamar(db, null, 'recibo', { p_pago: id })).toMatchObject({ permiso: 'AB-1', recibo: 1 })
  await guardar({})
  expect(await llamar(db, null, 'rifa_actual')).toMatchObject({ permiso: 'AB-1' })
})
test('la copia trae todo y recuerda cuándo se hizo', async () => {
  await apartar(ana, [976]); const id = await pagar(ana, [976], 4); await revisar(id, true)
  expect(await llamar(db, admin, 'admin_ultima_copia')).toEqual({ datos: null, completa: null })
  const c = await llamar<any>(db, admin, 'admin_copia')
  expect(c.boletos).toMatchObject([{ numero: 976, abonado: 4 }])
  expect(c.pagos).toMatchObject([{ id, comprobante: `${ana}/x`, recibo: 1 }])
  expect(c.pago_boletos).toEqual([{ pago_id: id, numero: 976, monto: 4 }])
  expect(c.clientes.map((x: any) => x.nombre)).toContain('Ana')
  await llamar(db, admin, 'admin_copia_lista', { p_completa: false })
  expect(await llamar(db, admin, 'admin_ultima_copia')).toMatchObject({ datos: expect.any(String), completa: null })
})
test('los datos del modo demo cargan', async () => {
  await db.exec('delete from eventos; delete from rifas')
  await db.exec(leer('src/lib/demo-datos.sql'))
  const r = await llamar<any>(db, null, 'rifa_actual'), portada = { rifa_actual: { ...r, creado: '2026-01-01T00:00:00+00:00' }, numeros_tomados: await llamar(db, null, 'numeros_tomados', { p_rifa: r.id }) }
  const archivo = new URL('../src/lib/demo-portada.json', import.meta.url)
  if (process.env.ACTUALIZAR_PORTADA) writeFileSync(archivo, JSON.stringify(portada))
  expect(JSON.parse(readFileSync(archivo, 'utf8'))).toEqual(portada) // si falla: ACTUALIZAR_PORTADA=1 npm test
  expect(await llamar(db, null, 'rifa_actual')).toMatchObject({ tomados: 380, total: 1000 })
  expect((await db.query<any>(`select count(*)::int n from pagos where estado = 'aprobado' and recibo is null`)).rows[0].n).toBe(0)
})
