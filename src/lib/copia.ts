import { downloadZip } from 'client-zip'
import { api, rpc } from './api'
import type { Copia } from './tipos'
import { bajar, fecha, placa, textoCsv } from './util'

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'application/pdf': 'pdf' }
// El nombre lo escribe el cliente: fuera todo lo que no sirva en un nombre de archivo.
const limpio = (s: string) => s.replace(/[^\p{L}\p{N} -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40)
const dia = (s: string) => new Date(s).toLocaleDateString('sv')

/** Arma el archivo .zip. `faltan` son los comprobantes que no se pudieron bajar. */
export async function armarCopia(fotos: boolean, avance: (hechos: number, total: number) => void) {
  const c = await rpc<Copia>('admin_copia'), a = await api
  const cliente = new Map(c.clientes.map(x => [x.id, x])), rifa = new Map(c.rifas.map(x => [x.id, x]))
  const numeros = new Map<string, Copia['pago_boletos']>()
  for (const x of c.pago_boletos) numeros.has(x.pago_id) ? numeros.get(x.pago_id)!.push(x) : numeros.set(x.pago_id, [x])
  const lista = (p: Copia['pagos'][number]) => (numeros.get(p.id) ?? []).map(n => placa(n.numero, rifa.get(p.rifa_id)!.total)).join(' ')

  const archivo = new Map<string, string>(), comprobantes: { name: string; input: Blob; lastModified: Date }[] = [], faltan: string[] = []
  const cola = fotos ? c.pagos.filter(p => p.comprobante) : [], total = cola.length; let hechos = 0
  avance(0, total)
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let p = cola.shift(); p; p = cola.shift()) {
      const base = `${dia(p.creado)} ${limpio(cliente.get(p.cliente_id)!.nombre)} ${lista(p).slice(0, 30).trim()} ${p.id.slice(0, 8)}`
      try {
        const b = await a.bajarArchivo(p.comprobante!), name = `comprobantes/${base}.${EXT[b.type] ?? 'bin'}`
        comprobantes.push({ name, input: b, lastModified: new Date(p.creado) }); archivo.set(p.id, name)
      } catch { faltan.push(base); archivo.set(p.id, 'NO SE PUDO DESCARGAR') }
      avance(++hechos, total)
    }
  }))

  const csv = (nombre: string, filas: (string | number)[][]) => ({ name: nombre + '.csv', input: textoCsv(filas) })
  const zip = await downloadZip([
    { name: 'LEEME.txt', input: `Copia del ${fecha(c.fecha)}\r\n\r\nclientes, numeros y pagos se abren con Excel. datos.json trae todo lo necesario para reconstruir la base de datos.\r\n${fotos ? `Comprobantes incluidos: ${comprobantes.length} de ${total}.` : 'Esta copia no incluye las fotos de los comprobantes.'}\r\n${faltan.length ? `\r\nNo se pudieron descargar:\r\n${faltan.join('\r\n')}\r\n` : ''}\r\nNo incluye las claves de los clientes.\r\nContiene datos personales: guárdala en un lugar privado.\r\n` },
    csv('clientes', [['Cliente', 'Teléfono', 'Cédula', 'Correo', 'Registrado'], ...c.clientes.map(x => [x.nombre, x.telefono, x.cedula, x.correo, fecha(x.creado)])]),
    csv('numeros', [['Rifa', 'Número', 'Cliente', 'Teléfono', 'Cédula', 'Precio', 'Abonado', 'Debe', 'Origen', 'Fecha'], ...c.boletos.map(b => { const x = cliente.get(b.cliente_id)!, r = rifa.get(b.rifa_id)!
      return [r.titulo, placa(b.numero, r.total), x.nombre, x.telefono, x.cedula, b.precio, b.abonado, +(b.precio - b.abonado).toFixed(2), b.origen, fecha(b.creado)] })]),
    csv('pagos', [['Rifa', 'Fecha', 'Recibo', 'Cliente', 'Teléfono', 'Monto', 'Método', 'Referencia', 'Estado', 'Motivo', 'Números', 'Origen', 'Comprobante'], ...c.pagos.map(p => { const x = cliente.get(p.cliente_id)!
      return [rifa.get(p.rifa_id)!.titulo, fecha(p.creado), p.recibo ?? '', x.nombre, x.telefono, p.monto, p.metodo, p.referencia, p.estado, p.motivo, lista(p), p.origen, archivo.get(p.id) ?? (p.comprobante ? 'No incluido' : '')] })]),
    { name: 'datos.json', input: JSON.stringify(c, null, 1) },
    ...comprobantes,
  ]).blob()
  return { zip, faltan: faltan.length, nombre: `copia-${fotos ? 'completa' : 'datos'}-${new Date(c.fecha).toLocaleString('sv').slice(0, 16).replace(' ', '-').replace(':', '')}.zip` }
}

export async function descargarCopia(fotos: boolean, avance: (hechos: number, total: number) => void) {
  if (import.meta.env.MODE === 'previa') throw new Error('La vista previa no deja descargar archivos. En la página publicada sí funciona.')
  const { zip, nombre, faltan } = await armarCopia(fotos, avance)
  bajar(zip, nombre)
  // Con fotos faltantes no cuenta como completa.
  await rpc('admin_copia_lista', { p_completa: fotos && !faltan })
  if (faltan) throw new Error(`La copia bajó, pero faltaron ${faltan} comprobantes. Revisa tu internet y vuelve a hacerla.`)
}
