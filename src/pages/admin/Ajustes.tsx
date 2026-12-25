import { useState, type FormEvent } from 'react'
import { rpc } from '../../lib/api'
import { useAccion, useRpc } from '../../lib/hooks'
import type { Metodo, Rifa } from '../../lib/tipos'
import { cifras, placa } from '../../lib/util'
import { Campo } from '../../components/ui'

const local = (s: string | null | undefined) => { if (!s) return ''; const d = new Date(s); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }

export function Ajustes({ rifa, rifas, refrescar, elegir }: { rifa: Rifa | null; rifas: Rifa[]; refrescar(): Promise<void>; elegir(id: string): void }) {
  const { ocupado, correr } = useAccion(); const [nueva, setNueva] = useState(!rifa); const r = nueva ? null : rifa; const cerrada = r?.estado === 'sorteada'
  const guardar = async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    const p = { ...f, id: r?.id ?? '', total: f.total ?? String(r?.total), fecha_sorteo: f.fecha_sorteo ? new Date(f.fecha_sorteo).toISOString() : '' }; let id = ''
    if (await correr(async () => { id = await rpc<string>('admin_guardar_rifa', { p }) }, 'Rifa guardada.')) { await refrescar(); elegir(id); setNueva(false) } }
  return <><div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="titular text-6xl">{nueva ? 'Rifa nueva' : 'Ajustes'}</h1>{rifa && <button className="btn btn-linea btn-chico" onClick={() => setNueva(n => !n)}>{nueva ? 'Cancelar' : 'Crear otra rifa'}</button>}</div>
    <form key={(r?.id ?? 'nueva') + (r?.estado ?? '')} onSubmit={guardar} className="max-w-4xl rounded-lg bg-white p-5 sm:p-7"><fieldset disabled={cerrada} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <div className="sm:col-span-2"><Campo etiqueta="Título" ayuda="Es lo más grande de la portada. Mejor corto."><input className="campo" name="titulo" required minLength={3} maxLength={80} defaultValue={r?.titulo ?? ''} /></Campo></div>
      <Campo etiqueta="Estado"><select className="campo" name="estado" defaultValue={cerrada ? 'cerrada' : r?.estado ?? 'borrador'}><option value="borrador">Borrador (oculta)</option><option value="activa">A la venta</option><option value="cerrada">Venta cerrada</option></select></Campo>
      <div className="sm:col-span-2 lg:col-span-3"><Campo etiqueta="Premio"><input className="campo" name="premio" required maxLength={160} defaultValue={r?.premio ?? ''} placeholder="Marca, modelo y año del carro" /></Campo></div>
      <div className="sm:col-span-2 lg:col-span-3"><Campo etiqueta="Descripción y condiciones"><textarea className="campo" name="descripcion" defaultValue={r?.descripcion ?? ''} /></Campo></div>
      <Campo etiqueta="Cantidad de números" ayuda={r?.tomados ? 'Ya hay números tomados: no se puede cambiar.' : '1000 va del 000 al 999.'}><input className="campo" name="total" type="number" min={10} max={10000} required disabled={!!r?.tomados} defaultValue={r?.total ?? 1000} /></Campo>
      <Campo etiqueta="Precio por número ($)"><input className="campo" name="precio" type="number" min="0.01" step="0.01" required defaultValue={r?.precio ?? ''} /></Campo>
      <Campo etiqueta="Abono mínimo ($)"><input className="campo" name="abono_minimo" type="number" min="0.01" step="0.01" required defaultValue={r?.abono_minimo ?? 1} /></Campo>
      <Campo etiqueta="Tasa Bs por dólar" ayuda="Vacío = solo dólares."><input className="campo" name="tasa_bs" type="number" min="0.0001" step="0.0001" defaultValue={r?.tasa_bs ?? ''} /></Campo>
      <Campo etiqueta="Horas para pagar un apartado"><input className="campo" name="horas_apartado" type="number" min={1} max={720} required defaultValue={r?.horas_apartado ?? 24} /></Campo>
      <Campo etiqueta="Máximo de números por persona"><input className="campo" name="max_por_cliente" type="number" min={1} required defaultValue={r?.max_por_cliente ?? 20} /></Campo>
      <Campo etiqueta="Fecha del sorteo"><input className="campo" name="fecha_sorteo" type="datetime-local" defaultValue={local(r?.fecha_sorteo)} /></Campo>
      <Campo etiqueta="Con qué lotería"><input className="campo" name="loteria" maxLength={120} defaultValue={r?.loteria ?? ''} /></Campo>
      <Campo etiqueta="WhatsApp del organizador" ayuda="Con código: 58414…"><input className="campo" name="whatsapp" type="tel" defaultValue={r?.whatsapp ?? ''} /></Campo>
      <Campo etiqueta="Número del permiso de CONALOT" ayuda="Cópialo tal como sale en el documento. Se verá en la página y en los recibos. Vacío = no se muestra."><input className="campo" name="permiso" maxLength={60} defaultValue={r?.permiso ?? ''} /></Campo>
      {!cerrada && <button className="btn btn-negro sm:col-span-2 lg:col-span-3" disabled={ocupado}>{nueva ? 'Crear rifa' : 'Guardar cambios'}</button>}</fieldset>{cerrada && <p className="mt-5 font-semibold">Esta rifa ya fue sorteada. Ganó el {placa(r!.ganador!, r!.total)}.</p>}</form>
    {!nueva && <Metodos />}
    {r && (r.estado === 'activa' || r.estado === 'cerrada') && <Ganador rifa={r} refrescar={refrescar} />}
    {!rifas.length && <p className="mt-4 text-gris">Crea la primera rifa para empezar.</p>}</>
}

function Metodos() {
  const { data, recargar } = useRpc<Metodo[]>('admin_metodos'); const { ocupado, correr } = useAccion()
  const guardar = async (e: FormEvent<HTMLFormElement>, id: string | null) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form)
    if (await correr(() => rpc('admin_guardar_metodo', { p_id: id, p_nombre: f.get('nombre'), p_detalle: f.get('detalle'), p_activo: f.get('activo') === 'on' }), 'Método guardado.')) { if (!id) form.reset(); await recargar() } }
  return <section className="mt-10 max-w-4xl"><h2 className="titular mb-4 text-5xl">Métodos de pago</h2><div className="grid gap-4 md:grid-cols-2">{[...(data ?? []), null].map(m => <form key={m?.id ?? 'nuevo'} onSubmit={e => guardar(e, m?.id ?? null)} className="space-y-3 rounded-lg bg-white p-5">
    <Campo etiqueta={m ? 'Nombre' : 'Agregar método'}><input className="campo" name="nombre" required minLength={2} maxLength={60} defaultValue={m?.nombre} placeholder="Pago móvil" /></Campo><Campo etiqueta="Datos para pagar"><textarea className="campo" name="detalle" defaultValue={m?.detalle} placeholder={'Banco\nTeléfono\nCédula'} /></Campo>
    <div className="flex items-center justify-between"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="activo" className="size-5 accent-asfalto" defaultChecked={m?.activo ?? true} />Visible</label><button className="btn btn-negro btn-chico" disabled={ocupado}>{m ? 'Guardar' : 'Agregar'}</button></div></form>)}</div></section>
}

function Ganador({ rifa, refrescar }: { rifa: Rifa; refrescar(): Promise<void> }) {
  const { ocupado, correr } = useAccion(); const n = cifras(rifa.total); const [num, setNum] = useState('')
  const enviar = async (e: FormEvent) => { e.preventDefault(); if (!confirm(`¿Registrar el ${num} como ganador? La rifa se cierra y no se puede deshacer.`)) return
    let g: { nombre: string; telefono: string; pagado: boolean } | null = null
    if (await correr(async () => { g = await rpc('admin_ganador', { p_rifa: rifa.id, p_numero: Number(num) }) }, 'Ganador registrado.')) { const x = g as { nombre: string; telefono: string; pagado: boolean } | null
      alert(x ? `Ganó ${x.nombre} (${x.telefono || 'sin teléfono'}).${x.pagado ? '' : ' Ojo: el número no estaba pagado completo.'}` : 'Ese número no fue vendido.'); await refrescar() } }
  return <section className="mt-10 max-w-4xl rounded-lg bg-senal p-5 sm:p-7"><h2 className="titular mb-2 text-5xl">Registrar ganador</h2><p className="mb-4">Escribe el número que salió en la lotería. La página lo anuncia y la rifa queda cerrada.</p><form onSubmit={enviar} className="flex flex-wrap gap-3"><input className="campo num !w-40 !text-3xl" aria-label="Número ganador" inputMode="numeric" required pattern={`\\d{${n}}`} value={num} onChange={e => setNum(e.target.value.replace(/\D/g, '').slice(0, n))} placeholder={'0'.repeat(n)} /><button className="btn btn-negro" disabled={ocupado || num.length !== n}>Registrar ganador</button></form></section>
}
