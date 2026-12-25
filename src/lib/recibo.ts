import { MARCA } from '../config'
import { esDemo } from './api'
import type { DatosRecibo } from './tipos'
import { dinero, fecha, placa } from './util'

const ASFALTO = '#16181a', SENAL = '#ffcc00', VIA = '#00704a', GRIS = '#565e64'
export const numeroRecibo = (r: { recibo: number }) => String(r.recibo).padStart(6, '0')
/** Dirección pública que confirma el recibo. En la demo no hay, porque los datos viven solo en ese navegador. */
export const enlaceRecibo = (id: string) => esDemo ? '' : `${location.origin}/recibo/${id}`
export const saldoRecibo = (r: DatosRecibo) => +r.numeros.reduce((s, n) => s + (n.saldo ?? 0), 0).toFixed(2)

/** Dibuja el recibo como imagen PNG, lista para guardar o enviar. */
export async function dibujarRecibo(r: DatosRecibo, enlace = enlaceRecibo(r.id)): Promise<Blob> {
  const titular = (n: number) => `italic 900 ${n}px "Barlow Condensed"`, cifra = (n: number) => `700 ${n}px "Barlow Condensed"`, texto = (n: number, peso = 400) => `${peso} ${n}px Barlow`
  await Promise.all([titular(80), cifra(80), texto(30), texto(30, 600)].map(f => document.fonts.load(f)))
  const A = 1080, M = 80, util = A - M * 2
  const c = document.createElement('canvas'), x = c.getContext('2d')!

  // Placas: más pequeñas mientras más números traiga el pago.
  const cant = r.numeros.length, tam = cant <= 3 ? 130 : cant <= 12 ? 84 : 52, hueco = tam * .16
  x.font = cifra(tam)
  const anchoP = x.measureText(placa(0, r.total)).width + tam * .5, altoP = tam * 1.16
  const porFila = Math.max(1, Math.floor((util + hueco) / (anchoP + hueco))), filas = Math.ceil(cant / porFila)

  const saldo = saldoRecibo(r)
  const datos: [string, string][] = [['A nombre de', r.nombre], ['Premio', r.premio], ['Forma de pago', r.metodo], ['Fecha del pago', fecha(r.fecha)],
    ['Sorteo', [r.fecha_sorteo ? fecha(r.fecha_sorteo) : 'Fecha por anunciar', r.loteria].filter(Boolean).join(', ')],
    ...(r.permiso ? [['Autorización', `CONALOT, permiso N.º ${r.permiso}`] as [string, string]] : [])]
  const partir = (s: string, ancho: number) => { const l: string[] = []; let a = ''
    for (const p of s.split(/\s+/)) { const n = a ? a + ' ' + p : p; if (x.measureText(n).width > ancho && a) { l.push(a); a = p } else a = n }
    return a ? [...l, a] : l }
  x.font = texto(34, 600)
  const lineas = datos.map(([k, v]) => [k, partir(v, util - 300)] as const)

  const yPlacas = 610, yDatos = yPlacas + filas * (altoP + hueco) + 40
  const altoDatos = lineas.reduce((s, [, l]) => s + 44 * l.length + 36, 0), ySaldo = yDatos + altoDatos + 24, yPie = ySaldo + 130 + 50
  const alto = Math.ceil(yPie + (enlace ? 220 : 70) + 60)
  c.width = A; c.height = alto
  x.textBaseline = 'alphabetic'
  x.fillStyle = '#fff'; x.fillRect(0, 0, A, alto)

  // Cabecera
  x.fillStyle = SENAL; x.fillRect(0, 0, A, 330)
  x.fillStyle = ASFALTO
  x.font = titular(56); x.fillText(MARCA, M, 100)
  x.textAlign = 'right'; x.font = cifra(46); x.fillText(`N.º ${numeroRecibo(r)}`, A - M, 100); x.textAlign = 'left'
  let t = 128; do { x.font = titular(t); t -= 4 } while (x.measureText('Recibo de pago').width > util)
  x.fillText('Recibo de pago', M - 4, 262)
  x.save(); x.beginPath(); x.rect(0, 318, A, 28); x.clip(); x.fillRect(0, 318, A, 28); x.fillStyle = SENAL
  for (let i = -40; i < A + 40; i += 80) { x.beginPath(); x.moveTo(i, 346); x.lineTo(i + 40, 346); x.lineTo(i + 53, 318); x.lineTo(i + 13, 318); x.fill() }
  x.restore()

  // Monto
  x.fillStyle = GRIS; x.font = texto(34); x.fillText('Recibimos', M, 420)
  x.fillStyle = ASFALTO; x.font = titular(130); x.fillText(dinero(r.monto), M - 4, 540); const finMonto = M + x.measureText(dinero(r.monto)).width + 28
  x.font = texto(34); x.fillStyle = GRIS; x.fillText(cant === 1 ? 'por el número' : `por ${cant} números`, finMonto, 540)

  // Números
  x.font = cifra(tam); x.textAlign = 'center'
  r.numeros.forEach((n, i) => {
    const px = M + (i % porFila) * (anchoP + hueco), py = yPlacas + Math.floor(i / porFila) * (altoP + hueco)
    x.lineWidth = Math.max(4, tam * .06); x.strokeStyle = n.vigente ? ASFALTO : '#aab0b5'; x.fillStyle = '#fff'
    x.beginPath(); x.roundRect(px + 3, py + 3, anchoP - 6, altoP - 6, tam * .15); x.fill(); x.stroke()
    x.fillStyle = n.vigente ? ASFALTO : '#aab0b5'; x.fillText(placa(n.numero, r.total), px + anchoP / 2, py + altoP * .5 + tam * .35)
  })
  x.textAlign = 'left'

  // Datos
  let y = yDatos
  for (const [k, l] of lineas) {
    x.fillStyle = '#d5d9dc'; x.fillRect(M, y, util, 2)
    x.fillStyle = GRIS; x.font = texto(32); x.fillText(k, M, y + 46)
    x.fillStyle = ASFALTO; x.font = texto(34, 600); l.forEach((s, i) => x.fillText(s, M + 300, y + 46 + i * 44))
    y += 44 * l.length + 36
  }

  // Saldo
  const anulado = r.numeros.some(n => !n.vigente), listo = saldo <= 0 && !anulado
  x.fillStyle = listo ? VIA : anulado ? '#cf1626' : ASFALTO; x.beginPath(); x.roundRect(M, ySaldo, util, 130, 14); x.fill()
  x.fillStyle = '#fff'; x.font = titular(64)
  const aviso = listo ? 'Pagado completo' : anulado ? 'Tiene números que ya no son suyos' : cant === 1 ? 'Falta por pagar' : 'Falta por estos números'
  let a = 64; while (x.measureText(aviso).width > (listo || anulado ? util - 80 : util - 330) && a > 30) x.font = titular(a -= 2)
  x.fillText(aviso, M + 36, ySaldo + 87)
  if (!listo && !anulado) { x.fillStyle = SENAL; x.textAlign = 'right'; x.fillText(dinero(saldo), A - M - 36, ySaldo + 87); x.textAlign = 'left' }

  // Pie
  let xPie = M, y0 = yPie + 34
  if (enlace) {
    const { default: qrcode } = await import('qrcode-generator')
    const q = qrcode(0, 'M'); q.addData(enlace); q.make()
    const n = q.getModuleCount(), m = Math.floor(220 / n)
    x.fillStyle = ASFALTO
    for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (q.isDark(f, k)) x.fillRect(M + k * m, yPie + f * m, m, m)
    xPie = M + n * m + 40; y0 = yPie + 44
    x.font = texto(34, 600); x.fillText('Escanea para comprobar', xPie, y0); x.fillText('que este recibo es real.', xPie, y0 + 44); y0 += 110
  }
  x.fillStyle = GRIS; x.font = texto(28); x.fillText('Recibo interno de la rifa. No es una factura fiscal.', xPie, y0)
  return new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error('No se pudo crear el recibo.')), 'image/png'))
}
