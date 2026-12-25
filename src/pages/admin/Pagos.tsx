import { useEffect, useState, type FormEvent } from 'react'
import { api, rpc } from '../../lib/api'
import { useAccion, useRpc } from '../../lib/hooks'
import type { Pago } from '../../lib/tipos'
import { bs, dinero, fecha, mensaje, placa } from '../../lib/util'
import { DialogoRecibo } from '../../components/Recibo'
import { Campo, Cargando, Dialogo, Placa } from '../../components/ui'
import type { Seccion } from './Panel'

export function Pagos({ rifa, refrescar }: Seccion) {
  const { data, error, recargar } = useRpc<Pago[]>('admin_pagos', { p_rifa: rifa.id }, 12000); const [ver, setVer] = useState<Pago | null>(null); const [recibo, setRecibo] = useState<Pago | null>(null); const [cuantos, setCuantos] = useState(50)
  if (error) return <p role="alert" className="text-freno">{error}</p>
  if (!data) return <Cargando />
  const pend = data.filter(p => p.estado === 'pendiente'), resto = data.filter(p => p.estado !== 'pendiente')
  return <><h1 className="titular mb-6 text-6xl">Pagos</h1>
    <h2 className="num mb-3 text-2xl">Por revisar</h2>
    {pend.length ? <ul className="grid gap-4 xl:grid-cols-2">{pend.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-white p-5"><div><p className="num text-4xl leading-none">{dinero(p.monto)}</p><p className="mt-1 font-semibold">{p.nombre}</p><p className="text-[15px] text-gris">{p.metodo} · ref. {p.referencia || 'sin referencia'} · {fecha(p.creado)}</p><p className="mt-2 flex flex-wrap gap-1.5">{p.numeros?.map(n => <Placa key={n} className="text-2xl">{placa(n, rifa.total)}</Placa>)}</p></div><button className="btn btn-negro" onClick={() => setVer(p)}>Revisar</button></li>)}</ul> : <p className="rounded-lg bg-white p-6 text-gris">Todo al día. Los pagos nuevos aparecen aquí solos.</p>}
    <h2 className="num mb-3 mt-10 text-2xl">Historial</h2>
    <ul className="divide-y divide-[#dfe3e6] rounded-lg bg-white px-5">{resto.slice(0, cuantos).map(p => <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 py-3"><p><b className="num text-xl">{dinero(p.monto)}</b> {p.nombre} · {p.numeros?.map(n => placa(n, rifa.total)).join(', ')}<span className="block text-[15px] text-gris">{p.metodo}{p.referencia && ` · ref. ${p.referencia}`} · {fecha(p.creado)}</span></p><p className={`font-bold ${p.estado === 'aprobado' ? 'text-via' : 'text-freno'}`}>{p.estado === 'aprobado' ? 'Aprobado' : `Rechazado: ${p.motivo}`}{p.estado === 'aprobado' && <button className="ml-4 min-h-11 font-semibold text-asfalto underline" onClick={() => setRecibo(p)}>Recibo</button>}{p.comprobante && <button className="ml-4 min-h-11 font-semibold text-asfalto underline" onClick={() => setVer(p)}>Comprobante</button>}</p></li>)}</ul>
    {resto.length > cuantos && <button className="btn btn-linea mt-4" onClick={() => setCuantos(c => c + 100)}>Ver más</button>}
    {recibo && <DialogoRecibo pago={recibo.id} telefono={recibo.telefono} cerrar={() => setRecibo(null)} />}
    {ver && <Revisar p={ver} aprobado={() => setRecibo(ver)} rifa={rifa} cerrar={() => setVer(null)} listo={async () => { await Promise.all([recargar(), refrescar()]) }} />}</>
}

function Revisar({ p, rifa, cerrar, listo, aprobado }: { p: Pago; aprobado(): void; rifa: Seccion['rifa']; cerrar(): void; listo(): Promise<void> }) {
  const { ocupado, correr } = useAccion(); const [src, setSrc] = useState(''); const [mal, setMal] = useState(''); const [noImagen, setNoImagen] = useState(false); const [rechazar, setRechazar] = useState(false)
  useEffect(() => { if (p.comprobante) api.then(a => a.verArchivo(p.comprobante!)).then(setSrc, e => setMal(mensaje(e))) }, [p])
  const decidir = async (ok: boolean, motivo = '') => { if (await correr(() => rpc('admin_revisar_pago', { p_pago: p.id, p_aprobar: ok, p_motivo: motivo }), ok ? 'Pago aprobado.' : 'Pago rechazado.')) { await listo(); cerrar(); if (ok) aprobado() } }
  return <Dialogo titulo={dinero(p.monto)} cerrar={cerrar} ancho="min(40rem, calc(100vw - 1.5rem))">
    <p><b>{p.nombre}</b> · {p.telefono}<br />{p.metodo} · ref. <b>{p.referencia || 'sin referencia'}</b>{rifa.tasa_bs && ` · ${bs(p.monto, rifa.tasa_bs)}`}</p>
    <div className="my-5 grid min-h-40 place-items-center rounded-md bg-niebla p-3">{mal ? <p className="text-freno">{mal}</p> : !src ? <Cargando /> : noImagen ? <a className="btn btn-linea" href={src} target="_blank" rel="noreferrer">Abrir PDF</a> : <img src={src} alt="Comprobante de pago" className="max-h-[50dvh]" onError={() => setNoImagen(true)} />}</div>
    {p.estado === 'pendiente' && (rechazar ? <form className="space-y-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void decidir(false, String(new FormData(e.currentTarget).get('motivo'))) }}><Campo etiqueta="Motivo" ayuda="El cliente lo verá."><input className="campo" name="motivo" required autoFocus placeholder="No aparece en la cuenta" /></Campo><div className="flex flex-wrap gap-3"><button className="btn bg-freno text-white" disabled={ocupado}>Rechazar pago</button><button type="button" className="btn btn-linea" onClick={() => setRechazar(false)}>Volver</button></div></form>
      : <div className="flex flex-wrap gap-3"><button className="btn flex-1 bg-via text-white" disabled={ocupado} onClick={() => decidir(true)}>Aprobar pago</button><button className="btn btn-linea" onClick={() => setRechazar(true)}>Rechazar</button></div>)}</Dialogo>
}
