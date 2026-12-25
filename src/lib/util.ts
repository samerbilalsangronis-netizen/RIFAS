export const dinero = (n: number | string) => {
  const v = Number(n)
  return '$' + v.toLocaleString('es-VE', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })
}
export const bs = (n: number, tasa: number | null) => tasa ? 'Bs ' + (n * tasa).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''
export const cifras = (total: number) => String(total - 1).length
export const placa = (n: number, total: number) => String(n).padStart(cifras(total), '0')
export const fecha = (s: string, hora = true) => new Date(s).toLocaleString('es-VE', { day: 'numeric', month: 'short', year: 'numeric', ...(hora ? { hour: 'numeric', minute: '2-digit' } : {}) } as Intl.DateTimeFormatOptions)
export const falta = (s: string) => {
  const m = Math.max(0, Math.round((+new Date(s) - Date.now()) / 60000))
  return m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor(m % 1440 / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`
}
export const mensaje = (e: unknown) => e instanceof Error ? e.message : 'Algo falló. Intenta otra vez.'
export const whatsapp = (tel: string, texto: string) => {
  let t = tel.replace(/\D/g, '')
  if (/^0\d{10}$/.test(t)) t = '58' + t.slice(1)
  return `https://wa.me/${t}?text=${encodeURIComponent(texto)}`
}

export function bajar(b: Blob, nombre: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(b); a.download = nombre; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

export function textoCsv(filas: (string | number)[][]) {
  // Excel ejecuta celdas que empiezan con = + - @; se neutralizan porque estos datos los escriben los clientes.
  const celda = (v: string | number) => {
    let s = typeof v === 'number' ? String(v).replace('.', ',') : v
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s
    return `"${s.replace(/"/g, '""')}"`
  }
  return '\ufeff' + filas.map(f => f.map(celda).join(';')).join('\r\n')
}
export const bajarCsv = (nombre: string, filas: (string | number)[][]) => bajar(new Blob([textoCsv(filas)], { type: 'text/csv;charset=utf-8' }), nombre + '.csv')

/** Las fotos de teléfono pesan mucho: se reducen antes de subir. */
export async function prepararComprobante(f: File): Promise<Blob> {
  if (f.type === 'application/pdf') {
    if (f.size > 5 * 1024 * 1024) throw new Error('El PDF pesa más de 5 MB.')
    return f
  }
  let img: ImageBitmap
  try { img = await createImageBitmap(f) } catch { throw new Error('No se pudo abrir esa imagen. Prueba con una captura de pantalla.') }
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error('No se pudo procesar la imagen.')), 'image/jpeg', .82))
}
