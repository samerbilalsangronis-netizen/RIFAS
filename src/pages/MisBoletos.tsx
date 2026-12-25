import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Copy, Paperclip } from 'lucide-react'
import { api, rpc } from '../lib/api'
import { useAccion, useAviso, useRpc, useSesion } from '../lib/hooks'
import type { Metodo, MiBoleto, Pago, Rifa } from '../lib/tipos'
import { bs, dinero, falta, fecha, placa, prepararComprobante, whatsapp } from '../lib/util'
import { Cabecera } from '../components/Marco'
import { DialogoRecibo } from '../components/Recibo'
import { Barra, Campo, Cargando, Dialogo, Placa } from '../components/ui'

const saldo = (b: MiBoleto) => +(b.precio - b.abonado - b.en_revision).toFixed(2)

export default function MisBoletos() {
  const { perfil } = useSesion()
  const { data: boletos, error, recargar } = useRpc<MiBoleto[]>('mis_boletos', {}, 20000)
  const { data: pagos, recargar: recargarPagos } = useRpc<Pago[]>('mis_pagos', {}, 20000)
  const { data: rifa } = useRpc<Rifa | null>('rifa_actual')
  const lugar = useLocation(), ir = useNavigate()
  const [pagando, setPagando] = useState<{ rifa: string; nums: number[] } | null>(null)
  const [recibo, setRecibo] = useState('')
  const { ocupado, correr } = useAccion()
  // Al venir de apartar, el pago se abre solo con esos números.
  useEffect(() => {
    const nums = (lugar.state as { pagar?: number[] } | null)?.pagar
    if (nums && rifa && boletos) { setPagando({ rifa: rifa.id, nums }); ir('.', { replace: true, state: null }) }
  }, [lugar.state, rifa, boletos, ir])
  const grupos = useMemo(() => {
    const m = new Map<string, MiBoleto[]>()
    for (const b of boletos ?? []) m.set(b.rifa_id, [...(m.get(b.rifa_id) ?? []), b])
    return [...m.values()]
  }, [boletos])
  const todo = async () => { await Promise.all([recargar(), recargarPagos()]) }

  return <><Cabecera /><main className="mx-auto max-w-5xl px-4 py-10 sm:px-8 sm:py-14">
    <h1 className="titular text-6xl sm:text-7xl">Mis números</h1>
    <p className="mt-2 text-gris">{perfil?.nombre}</p>
    {error ? <p role="alert" className="mt-8 text-freno">{error}</p> : !boletos ? <Cargando /> : !boletos.length ?
      <div className="mt-10 rounded-lg bg-senal p-8"><p className="mb-5 text-xl font-semibold">Todavía no tienes números.</p><Link to="/#numeros" className="btn btn-negro">Elegir mi número</Link></div> :
      grupos.map(g => {
        const deuda = g.filter(b => saldo(b) > 0), abierta = g[0].rifa_estado === 'activa' || g[0].rifa_estado === 'cerrada'
        return <section key={g[0].rifa_id} className="mt-10">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <h2 className="num text-3xl">{g[0].rifa}</h2>
            <div className="flex flex-wrap gap-3">
              {abierta && deuda.length > 0 && <button className="btn btn-negro" onClick={() => setPagando({ rifa: g[0].rifa_id, nums: deuda.map(b => b.numero) })}>Pagar o abonar</button>}
              {g[0].rifa_estado === 'activa' && <Link to="/#numeros" className="btn btn-linea">Comprar otro</Link>}
            </div></div>
          <ul className="grid gap-4 md:grid-cols-2">{g.map(b => {
            const pagado = b.abonado >= b.precio, gano = b.ganador === b.numero
            const ultimo = b.abonado > 0 ? pagos?.find(p => p.rifa_id === b.rifa_id && p.estado === 'aprobado' && p.numeros?.includes(b.numero)) : undefined
            return <li key={b.numero} className={`flex items-center gap-5 rounded-lg p-4 ${gano ? 'bg-senal' : 'bg-niebla'}`}>
              <Placa className="shrink-0 text-6xl">{placa(b.numero, b.total)}</Placa>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{gano ? '¡Número ganador!' : pagado ? 'Pagado' : b.en_revision > 0 ? 'Pago en revisión' : b.abonado > 0 ? 'Abonado' : b.vence ? `Apartado, vence en ${falta(b.vence)}` : 'Apartado'}</p>
                <div className="my-2"><Barra pagado={b.abonado} revision={b.en_revision} total={b.precio} /></div>
                <p className="text-[15px]">{dinero(b.abonado)} de {dinero(b.precio)}{b.en_revision > 0 && ` · ${dinero(b.en_revision)} por aprobar`}</p>
                <div className="mt-1 flex flex-wrap gap-x-4 text-[15px] font-semibold">
                  {ultimo && <button className="min-h-11 underline underline-offset-4" onClick={() => setRecibo(ultimo.id)}>Ver recibo</button>}
                  {abierta && saldo(b) > 0 && <button className="min-h-11 underline underline-offset-4" onClick={() => setPagando({ rifa: b.rifa_id, nums: [b.numero] })}>Abonar a este</button>}
                  {abierta && b.abonado === 0 && b.en_revision === 0 && <button className="min-h-11 text-gris underline underline-offset-4" disabled={ocupado} onClick={() => confirm(`¿Soltar el ${placa(b.numero, b.total)}? Cualquiera podrá tomarlo.`) && correr(() => rpc('soltar', { p_rifa: b.rifa_id, p_numero: b.numero }), 'Número soltado.').then(todo)}>Soltar</button>}
                </div>
              </div></li>
          })}</ul></section>
      })}
    {!!pagos?.length && <section className="mt-14"><h2 className="titular mb-4 text-5xl">Mis pagos</h2>
      <ul className="divide-y divide-[#cfd4d8] border-y border-[#cfd4d8]">{pagos.map(p => <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
        <p><b className="num text-2xl">{dinero(p.monto)}</b> · {p.metodo} · {(p.numeros ?? []).map(n => placa(n, p.total)).join(', ')}<span className="block text-[15px] text-gris">{fecha(p.creado)}</span></p>
        <p className={`font-bold ${p.estado === 'aprobado' ? 'text-via' : p.estado === 'rechazado' ? 'text-freno' : ''}`}>{{ pendiente: 'En revisión', aprobado: 'Aprobado', rechazado: 'Rechazado' }[p.estado]}{p.motivo && <span className="block text-[15px] font-normal">{p.motivo}</span>}{p.estado === 'aprobado' && <button className="ml-4 min-h-11 font-semibold text-asfalto underline underline-offset-4" onClick={() => setRecibo(p.id)}>Ver recibo</button>}</p></li>)}</ul></section>}
    </main>
    {recibo && <DialogoRecibo pago={recibo} cerrar={() => setRecibo('')} />}
    {pagando && boletos && <Pagar boletos={boletos.filter(b => b.rifa_id === pagando.rifa && saldo(b) > 0)} iniciales={pagando.nums} rifa={rifa?.id === pagando.rifa ? rifa : null} cerrar={() => setPagando(null)} listo={todo} />}
  </>
}

function Pagar({ boletos, iniciales, rifa, cerrar, listo }: { boletos: MiBoleto[]; iniciales: number[]; rifa: Rifa | null; cerrar(): void; listo(): Promise<void> }) {
  const { perfil } = useSesion(); const avisar = useAviso(); const { ocupado, correr } = useAccion()
  const { data: metodos } = useRpc<Metodo[]>('metodos')
  const [nums, setNums] = useState(iniciales)
  const [monto, setMonto] = useState<string | null>(null)   // null = todo
  const [metodo, setMetodo] = useState(''); const [archivo, setArchivo] = useState<File | null>(null); const [enviado, setEnviado] = useState('')
  const elegidos = boletos.filter(b => nums.includes(b.numero)); const total = +elegidos.reduce((s, b) => s + saldo(b), 0).toFixed(2)
  const pagar = monto === null ? total : Number(monto.replace(',', '.')) || 0
  const m = metodos?.find(x => x.nombre === metodo)
  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const ref = String(new FormData(e.currentTarget).get('referencia'))
    if (!elegidos.length) return avisar('Elige al menos un número.', 'mal')
    if (pagar > total) return avisar(`El monto supera lo que falta: ${dinero(total)}.`, 'mal')
    if (!archivo) return avisar('Adjunta el comprobante.', 'mal')
    const ok = await correr(async () => {
      const ruta = await (await api).subir(await prepararComprobante(archivo))
      await rpc('reportar_pago', { p_rifa: elegidos[0].rifa_id, p_numeros: elegidos.map(b => b.numero), p_monto: pagar, p_metodo: metodo, p_referencia: ref, p_comprobante: ruta })
    })
    if (ok) { setEnviado(`Hola, soy ${perfil?.nombre}. Envié un pago de ${dinero(pagar)} por ${metodo} (ref. ${ref || 'sin referencia'}) para: ${elegidos.map(b => placa(b.numero, b.total)).join(', ')}.`); await listo() }
  }
  if (enviado) return <Dialogo titulo="Pago enviado" cerrar={cerrar}><p className="mb-6">El organizador ya lo tiene en su panel. Cuando lo apruebe, lo verás aquí en "Mis números".</p>
    <div className="flex flex-wrap gap-3">{rifa?.whatsapp && <a className="btn btn-negro" href={whatsapp(rifa.whatsapp, enviado)} target="_blank" rel="noreferrer">Avisar por WhatsApp</a>}<button className="btn btn-linea" onClick={cerrar}>Listo</button></div></Dialogo>
  return <Dialogo titulo="Pagar o abonar" cerrar={cerrar} ancho="min(38rem, calc(100vw - 1.5rem))"><form onSubmit={enviar} className="space-y-6">
    <fieldset><legend className="mb-2 font-semibold">¿Qué números?</legend><div className="flex flex-wrap gap-2">{boletos.map(b => { const s = nums.includes(b.numero)
      return <button type="button" key={b.numero} aria-pressed={s} onClick={() => { setNums(v => s ? v.filter(x => x !== b.numero) : [...v, b.numero]); setMonto(null) }} className={`num min-h-12 rounded-md border-2 border-asfalto px-3 text-2xl leading-none ${s ? 'bg-asfalto text-senal' : 'bg-white'}`}>{placa(b.numero, b.total)}<span className="block pt-0.5 text-sm">{dinero(saldo(b))}</span></button> })}</div></fieldset>
    <fieldset><legend className="mb-2 font-semibold">¿Cuánto?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-md border-2 px-4 ${monto === null ? 'border-asfalto bg-senal' : 'border-[#b9bec3]'}`}><input type="radio" name="cuanto" className="size-5 accent-asfalto" checked={monto === null} onChange={() => setMonto(null)} /><span className="font-semibold">Todo: {dinero(total)}</span></label>
        <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-md border-2 px-4 ${monto !== null ? 'border-asfalto bg-senal' : 'border-[#b9bec3]'}`}><input type="radio" name="cuanto" className="size-5 accent-asfalto" checked={monto !== null} onChange={() => setMonto('')} /><span className="font-semibold">Un abono</span></label></div>
      {monto !== null && <div className="mt-3"><Campo etiqueta="Monto del abono en dólares" ayuda={rifa ? `Mínimo ${dinero(Math.min(rifa.abono_minimo, total))}` : undefined}><input className="campo" autoFocus inputMode="decimal" required value={monto} onChange={e => setMonto(e.target.value.replace(/[^\d.,]/g, ''))} /></Campo></div>}
      {rifa?.tasa_bs && pagar > 0 && <p className="mt-2">En bolívares: <b>{bs(pagar, rifa.tasa_bs)}</b></p>}</fieldset>
    <fieldset><legend className="mb-2 font-semibold">¿Cómo pagaste?</legend>{metodos && !metodos.length && <p className="text-freno">El organizador aún no ha configurado métodos de pago.</p>}
      <div className="flex flex-wrap gap-2">{metodos?.map(x => <button type="button" key={x.id} aria-pressed={x.nombre === metodo} onClick={() => setMetodo(x.nombre)} className={`btn btn-chico ${x.nombre === metodo ? 'btn-negro' : 'btn-linea'}`}>{x.nombre}</button>)}</div>
      {m?.detalle && <div className="mt-3 flex items-start justify-between gap-3 rounded-md bg-niebla p-4"><p className="whitespace-pre-line">{m.detalle}</p>
        <button type="button" aria-label="Copiar datos" className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-white" onClick={() => navigator.clipboard.writeText(m.detalle).then(() => avisar('Datos copiados.'), () => avisar('No se pudo copiar.', 'mal'))}><Copy className="size-5" /></button></div>}</fieldset>
    <Campo etiqueta="Número de referencia"><input className="campo" name="referencia" maxLength={60} inputMode="numeric" /></Campo>
    <label className="btn btn-linea w-full cursor-pointer has-[:focus-visible]:outline-3"><Paperclip className="size-5 shrink-0" /><span className="truncate py-1">{archivo?.name ?? 'Adjuntar comprobante (foto o PDF)'}</span><input type="file" accept="image/*,application/pdf" className="sr-only" onChange={e => setArchivo(e.target.files?.[0] ?? null)} /></label>
    <button className="btn btn-negro w-full" disabled={ocupado || !metodo || !archivo || !elegidos.length || pagar <= 0}>{ocupado ? 'Enviando…' : `Enviar pago de ${dinero(pagar)}`}</button>
  </form></Dialogo>
}
