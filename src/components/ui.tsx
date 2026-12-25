import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialogo({ titulo, cerrar, children, ancho }: { titulo: string; cerrar(): void; children: ReactNode; ancho?: string }) {
  const ref = useRef<HTMLDialogElement>(null); const id = useId()
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-labelledby={id} style={{ width: ancho }} onCancel={e => { e.preventDefault(); cerrar() }} onMouseDown={e => { if (e.target === ref.current) cerrar() }}>
    <div className="curvas h-3" />
    <div className="p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id={id} className="titular text-4xl">{titulo}</h2>
        <button type="button" onClick={cerrar} aria-label="Cerrar" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-niebla"><X /></button>
      </div>
      {children}
    </div>
  </dialog>
}
export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1 block font-semibold">{etiqueta}</span>{children}{ayuda && <span className="mt-1 block text-[15px] text-gris">{ayuda}</span>}</label>
}
export function Placa({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`num inline-block rounded-[.16em] border-[.05em] border-asfalto bg-white px-[.22em] pb-[.02em] text-center leading-[1.08] text-asfalto ${className}`}>{children}</span>
}
export function Barra({ pagado, revision = 0, total }: { pagado: number; revision?: number; total: number }) {
  return <div className="flex h-2.5 overflow-hidden rounded-sm bg-[#d5d9dc]" role="img" aria-label={`Pagado ${Math.round(pagado / total * 100)} por ciento`}>
    <div className="bg-via" style={{ width: `${pagado / total * 100}%` }} /><div className="curvas" style={{ width: `${revision / total * 100}%`, backgroundSize: 'auto' }} /></div>
}
export const Cargando = ({ children = 'Cargando…' }: { children?: ReactNode }) => <p className="px-4 py-16 text-center text-gris" role="status">{children}</p>
