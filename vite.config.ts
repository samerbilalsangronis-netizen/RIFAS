import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** Vista previa publicable como página suelta: solo admite tipos de archivo conocidos, así que pglite.data viaja como texto. */
function previa(activa: boolean): Plugin {
  const id = 'virtual:pglite-data'
  const buscar = `<meta name="claude:search" content="Página de una rifa de un carro con 1000 números. Se elige un número en una cuadrícula, se aparta, se paga completo o por abonos y se sube el comprobante; trae un panel de administración. Estilo de señales de carretera amarillas y negras, con video del carro en la montaña. Sorteo, raffle.">`
  return {
    name: 'previa',
    resolveId: s => s === id ? '\0' + id : undefined,
    load(s) {
      if (s !== '\0' + id) return
      if (!activa) return 'export default ""'
      const dir = dirname(createRequire(import.meta.url).resolve('@electric-sql/pglite'))
      return `export default ${JSON.stringify(readFileSync(join(dir, 'pglite.data')).toString('base64'))}`
    },
    transformIndexHtml: h => activa ? h.replace(', viewport-fit=cover', '').replace('</title>', '</title>\n    ' + buscar) : h,
    writeBundle(o) {
      if (!activa || !o.dir) return
      const dir = join(o.dir, 'assets')
      for (const f of readdirSync(dir)) if (/\.(data|woff)$/.test(f)) rmSync(join(dir, f))
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), previa(mode === 'previa')],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
}))
