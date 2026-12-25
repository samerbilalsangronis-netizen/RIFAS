import { useEffect, useRef } from 'react'

/** Curva de montaña de noche vista desde el volante. Sirve de fondo mientras no hay video. */
export function Carretera() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, x = c.getContext('2d')!; let id = 0, w = 0, h = 0, visible = true
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
    const medir = () => { const k = Math.min(devicePixelRatio, 1.5); w = c.width = c.clientWidth * k; h = c.height = c.clientHeight * k }
    const pinta = (t: number) => {
      const hz = h * .46, s = t / 1000
      const curva = (z: number) => Math.sin(s * .35 + z * .0) * w * .5 * (1 - z) ** 3 + Math.sin(s * .9) * w * .03 * (1 - z)
      const X = (z: number, lado: number) => w / 2 + curva(z) + lado * w * .75 * z   // z: 0 horizonte, 1 cámara
      const Y = (z: number) => hz + (h - hz) * z
      const cielo = x.createLinearGradient(0, 0, 0, hz); cielo.addColorStop(0, '#0b1a2b'); cielo.addColorStop(1, '#f08a24')
      x.fillStyle = cielo; x.fillRect(0, 0, w, h)
      for (const [alto, col, v] of [[.3, '#28384a', .02], [.17, '#17222d', .05]] as const) {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h)
        for (let i = 0; i <= 60; i++) { const u = i / 60 * 7 + Math.sin(s * .35) * 9 * v * 4 + alto * 40; x.lineTo(i / 60 * w, hz - h * alto * (.45 + .3 * Math.sin(u) + .18 * Math.sin(u * 2.3) + .06 * Math.sin(u * 6.1))) }
        x.lineTo(w, h); x.fill()
      }
      x.fillStyle = '#0f1512'; x.fillRect(0, hz, w, h)
      const franja = (a: number, b: number, col: string, z0 = 0, z1 = 1) => {
        x.fillStyle = col; x.beginPath(); const n = 14
        for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; x.lineTo(X(z, a), Y(z)) }
        for (let i = n; i >= 0; i--) { const z = z0 + (z1 - z0) * i / n; x.lineTo(X(z, b), Y(z)) } x.fill()
      }
      franja(-1, 1, '#26292c'); franja(-.94, -.9, '#f4f4f4'); franja(.9, .94, '#f4f4f4')
      for (let i = 0; i < 9; i++) { const p = ((i + s * 5) % 9) / 9, q = Math.min(1, p + .055); franja(-.025, .025, '#ffcc00', p ** 3, q ** 3) }
      for (let i = 0; i < 5; i++) {
        const z = (((i + s * 1.9) % 5) / 5) ** 3; if (z < .004) continue
        const a = w * .2 * z, px = X(z, 1.25), py = Y(z) - a * 1.9
        x.fillStyle = '#9aa0a5'; x.fillRect(px - a * .04, py, a * .08, a * 1.9)
        x.fillStyle = '#ffcc00'; x.fillRect(px - a * .42, py - a * .55, a * .84, a * 1.1)
        x.fillStyle = '#16181a'; x.beginPath(); for (const [u, v] of [[.28, -.42], [-.02, -.42], [-.3, 0], [-.02, .42], [.28, .42], [0, 0]]) x.lineTo(px + u * a, py + v * a); x.fill()
      }
      const luz = x.createRadialGradient(w / 2, h, 0, w / 2, h, h * .7); luz.addColorStop(0, 'rgb(255 244 200 / .28)'); luz.addColorStop(1, 'transparent')
      x.fillStyle = luz; x.fillRect(0, hz, w, h)
    }
    const ciclo = (t: number) => { if (visible) pinta(t); id = requestAnimationFrame(ciclo) }
    const ro = new ResizeObserver(() => { medir(); pinta(1200) }); ro.observe(c)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }); io.observe(c)
    if (!quieto) id = requestAnimationFrame(ciclo)
    return () => { cancelAnimationFrame(id); ro.disconnect(); io.disconnect() }
  }, [])
  return <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />
}
