import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, MemoryRouter, Route, Routes } from 'react-router'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import './index.css'
import { esDemo } from './lib/api'
import { ProveedorAvisos, ProveedorSesion, useSesion } from './lib/hooks'
import { Acceso } from './components/Acceso'
import { Cabecera } from './components/Marco'
import { Cargando } from './components/ui'
import Inicio from './pages/Inicio'
const MisBoletos = lazy(() => import('./pages/MisBoletos'))
const Recibo = lazy(() => import('./pages/Recibo'))
const Clave = lazy(() => import('./pages/Clave'))
const Panel = lazy(() => import('./pages/admin/Panel'))

function Aviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <><Cabecera /><main className="mx-auto max-w-xl px-4 py-24"><h1 className="titular mb-4 text-6xl">{titulo}</h1>{children}</main></>
}
function Protegida({ admin, children }: { admin?: boolean; children: ReactNode }) {
  const { listo, uid, perfil, pedirAcceso } = useSesion()
  if (!listo) return <Cargando />
  if (!uid) return <Aviso titulo="Inicia sesión"><p className="mb-6">Entra con tu cuenta para ver esta página.</p><button className="btn btn-negro" onClick={() => pedirAcceso()}>Entrar</button></Aviso>
  if (admin && !perfil?.es_admin) return <Aviso titulo="Solo para el organizador"><p className="mb-6">Tu cuenta no tiene acceso al panel.</p><Link className="btn btn-negro" to="/">Volver al inicio</Link></Aviso>
  return children
}
function App() {
  const { acceso } = useSesion()
  return <>
    {esDemo && <p className="no-print bg-freno px-3 py-1.5 text-center text-[15px] font-semibold text-white">Vista previa: precio y ventas de ejemplo</p>}
    <Suspense fallback={<Cargando />}><Routes>
      <Route path="/" element={<Inicio />} />
      <Route path="/mis-boletos" element={<Protegida><MisBoletos /></Protegida>} />
      <Route path="/recibo/:id" element={<Recibo />} />
      <Route path="/clave" element={<Protegida><Clave /></Protegida>} />
      <Route path="/panel/:seccion?" element={<Protegida admin><Panel /></Protegida>} />
      <Route path="*" element={<Aviso titulo="Curva equivocada"><p className="mb-6">Esta página no existe.</p><Link className="btn btn-negro" to="/">Volver al inicio</Link></Aviso>} />
    </Routes></Suspense>
    {acceso && <Acceso registro={acceso.registro} />}
  </>
}
// La vista previa se abre desde una dirección ajena, así que no puede usar la barra del navegador.
const Rutas = import.meta.env.MODE === 'previa' ? MemoryRouter : BrowserRouter
createRoot(document.getElementById('root')!).render(<StrictMode><Rutas><ProveedorAvisos><ProveedorSesion><App /></ProveedorSesion></ProveedorAvisos></Rutas></StrictMode>)
