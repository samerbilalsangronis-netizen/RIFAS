import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Shuffle, X } from 'lucide-react'
import { CARRO, FOTOS, VIDEO_INTRO, VIDEO_SONIDO } from '../config'
import { esDemo, rpc } from '../lib/api'
import { useAccion, useAviso, useRpc, useSesion } from '../lib/hooks'
import type { Rifa, Tomado } from '../lib/tipos'
import { bs, cifras, dinero, fecha, placa, whatsapp } from '../lib/util'
import { Carretera } from '../components/Carretera'
import { Cabecera, Pie } from '../components/Marco'
import { Cargando, Placa } from '../components/ui'
import ClickSpark from '../components/reactbits/ClickSpark'
import { ScrollVelocity } from '../components/reactbits/ScrollVelocity'

const DURACION = 5200

/** Cuentakilómetros de la intro: corre y se detiene en un número libre. */
function Rodillo({ cifra, i }: { cifra: string; i: number }) {
  return <span className="inline-block h-[1em] overflow-hidden align-top leading-none">
    <motion.span className="block" initial={{ y: '0em' }} animate={{ y: `-${20 + Number(cifra)}em` }} transition={{ duration: 3 + i * .5, ease: [.12, .7, .1, 1] }}>
      {Array.from({ length: 30 }, (_, n) => <span key={n} className="block h-[1em] leading-none">{n % 10}</span>)}
    </motion.span></span>
}

/** Se muestra de inmediato; `rifa` llega después y completa el precio y los disponibles. */
function Portada({ rifa, muestra }: { rifa?: Rifa; muestra: string }) {
  const quieto = useReducedMotion()
  const [intro, setIntro] = useState(() => !quieto && !location.hash && !sessionStorage.getItem('intro-vista'))
  useEffect(() => {
    if (!intro) return
    const t = setTimeout(() => setIntro(false), DURACION); document.body.style.overflow = 'hidden'
    return () => { clearTimeout(t); document.body.style.overflow = ''; sessionStorage.setItem('intro-vista', '1') }
  }, [intro])
  const vertical = matchMedia('(orientation: portrait)').matches
  return <section className={`relative min-h-[560px] ${esDemo ? 'h-[calc(100svh-3.6rem)] sm:h-[calc(100svh-2.2rem)]' : 'h-[100svh]'} overflow-hidden bg-asfalto text-white`}>
    {VIDEO_INTRO
      ? <video className={`absolute inset-0 size-full object-cover transition-transform duration-1000 ease-out ${intro ? '' : 'lg:translate-x-[17%]'}`} src={vertical ? VIDEO_INTRO.vertical : VIDEO_INTRO.ancho} poster={vertical ? VIDEO_INTRO.posterVertical : VIDEO_INTRO.posterAncho} autoPlay={!quieto} muted loop playsInline aria-hidden />
      : <Carretera />}
    <Cabecera sobre oculta={intro} />
    <AnimatePresence>
      {intro && <motion.div key="intro" className="absolute inset-0 z-20" exit={{ opacity: 0 }} transition={{ delay: .45, duration: .01 }}>
        <motion.div className="absolute inset-0 grid place-items-center content-end pb-[max(7rem,16svh)] sm:justify-items-start sm:pb-24 sm:pl-[6vw]" exit={{ x: '-120%', skewX: 14 }} transition={{ duration: .4, ease: 'easeIn' }}>
          <motion.div initial={{ scale: .5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: .7, ease: [.2, .8, .2, 1] }} aria-hidden>
            <Placa className="text-[min(34vw,13rem)] shadow-[0_.06em_0_rgb(0_0_0/.5)]">{muestra.split('').map((c, i) => <Rodillo key={i} cifra={c} i={i} />)}</Placa>
          </motion.div>
        </motion.div>
        {/* Barrido de señal de curva: tapa la pantalla y revela la portada */}
        <motion.div className="curvas absolute -inset-y-10 left-[-30%] w-[160%]" initial={{ x: '110%' }} exit={{ x: ['110%', '-110%'] }} transition={{ duration: .9, ease: [.6, 0, .3, 1] }} />
        <button onClick={() => setIntro(false)} className="btn btn-linea absolute bottom-6 right-4 sm:right-8">Saltar intro</button>
      </motion.div>}
    </AnimatePresence>
    {!intro && <>
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-asfalto via-asfalto/75 to-transparent sm:h-1/2" />
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-asfalto/85 to-transparent" />
      <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-asfalto/75 to-transparent max-sm:hidden lg:w-full lg:from-asfalto lg:from-[17%] lg:to-[50%]" />
      <motion.div className="absolute inset-x-0 bottom-0" initial={quieto ? false : { x: 160, skewX: -10, opacity: 0 }} animate={{ x: 0, skewX: 0, opacity: 1 }} transition={{ duration: .7, delay: .15, ease: [.15, .9, .2, 1] }}>
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-8 sm:pb-12">
          <h1 className="titular max-w-[10ch] text-[clamp(4.2rem,17vw,9rem)] lg:text-[min(9.6vw,18svh,10rem)] text-senal">{rifa?.titulo ?? `Gánate ${CARRO}`}</h1>
          <p className="mt-4 min-h-[3.4em] max-w-[34ch] text-xl sm:text-2xl">{rifa && `${rifa.premio}. ${rifa.total.toLocaleString('es-VE')} números, un ganador.`}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-5">
            <a href="#numeros" className="btn btn-senal !min-h-14 !px-8 !text-2xl">{!rifa || rifa.estado === 'activa' ? 'Elegir mi número' : 'Ver los números'}</a>
            <p className="num min-h-[1.5em] text-2xl max-sm:w-full">{rifa && <>{dinero(rifa.precio)} cada uno{rifa.estado === 'activa' && <span className="text-senal"> · quedan {(rifa.total - rifa.tomados).toLocaleString('es-VE')}</span>}</>}</p>
          </div>
        </div>
      </motion.div></>}
  </section>
}

export default function Inicio() {
  const { data: rifa, error, recargar: recargarRifa } = useRpc<Rifa | null>('rifa_actual', {}, 30000)
  const { data: tomados, recargar } = useRpc<Tomado[]>(rifa ? 'numeros_tomados' : null, { p_rifa: rifa?.id }, 15000)
  const { uid } = useSesion()
  useEffect(() => { void recargar() }, [uid, recargar])
  const [muestra] = useState(() => placa(Math.floor(Math.random() * 1000), 1000))
  const hayRifa = !!rifa
  useEffect(() => { if (hayRifa && location.hash === '#numeros') document.getElementById('numeros')?.scrollIntoView({ behavior: 'instant' }) }, [hayRifa])
  if (error && !rifa) return <><Cabecera /><main className="mx-auto max-w-xl px-4 py-24"><h1 className="titular mb-4 text-6xl">No pudimos cargar la rifa</h1><p role="alert" className="mb-6">{error}</p><button className="btn btn-negro" onClick={recargarRifa}>Intentar de nuevo</button></main></>
  if (rifa === null) return <><Cabecera /><main className="mx-auto max-w-xl px-4 py-24"><h1 className="titular mb-4 text-6xl">Pronto arrancamos</h1><p>Todavía no hay una rifa a la venta. Vuelve en unos días.</p></main></>
  return <>
    <main>
      <Portada rifa={rifa} muestra={muestra} />
      {!rifa ? <section id="numeros" className="min-h-[60svh] bg-senal"><Cargando>{esDemo ? 'Preparando los números de prueba. La primera vez puede tardar unos segundos…' : undefined}</Cargando></section> : <>
      {rifa.estado === 'activa' && tomados && <Franja rifa={rifa} tomados={tomados} />}
      {rifa.estado === 'sorteada' && rifa.ganador !== null && <section className="bg-via px-4 py-16 text-center text-white"><h2 className="titular text-6xl">Número ganador</h2><Placa className="mt-6 text-[min(40vw,14rem)]">{placa(rifa.ganador, rifa.total)}</Placa></section>}
      <Selector rifa={rifa} tomados={tomados} recargar={async () => { await Promise.all([recargar(), recargarRifa()]) }} />
      <Premio rifa={rifa} />
      <Sonido />
      <Detalles rifa={rifa} /></>}
    </main>
    <Pie>{rifa?.permiso && <p>Autorizada por CONALOT, permiso N.º {rifa.permiso}</p>}{rifa?.whatsapp && <a className="btn btn-senal" href={whatsapp(rifa.whatsapp, 'Hola, tengo una pregunta sobre la rifa.')} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}</Pie>
  </>
}

/** Placas de números libres que aceleran con el scroll. Se eligen una vez para que la franja no salte al refrescar. */
function Franja({ rifa, tomados }: { rifa: Rifa; tomados: Tomado[] }) {
  const [nums] = useState(() => { const t = new Set(tomados.map(x => x[0])); const l = Array.from({ length: rifa.total }, (_, i) => i).filter(i => !t.has(i)); const paso = Math.max(1, Math.floor(l.length / 14)); return l.filter((_, i) => i % paso === 0).slice(0, 14) })
  const ocupados = new Set(tomados.map(t => t[0])); const libres = nums.filter(n => !ocupados.has(n))
  if (libres.length < 5) return null
  return <div aria-hidden className="bg-asfalto py-5"><ScrollVelocity velocity={70} numCopies={4} draggable skewWithVelocity={12} scrollerClassName="!drop-shadow-none"
    texts={[<span key="f" className="num inline-flex items-center gap-4 text-5xl leading-none tracking-normal text-senal sm:text-6xl"><span className="titular">Libres</span>{libres.map(n => <Placa key={n}>{placa(n, rifa.total)}</Placa>)}</span>]} /></div>
}

function Selector({ rifa, tomados, recargar }: { rifa: Rifa; tomados?: Tomado[]; recargar(): Promise<void> }) {
  const [elegidos, setElegidos] = useState<number[]>([])
  const [grupo, setGrupo] = useState(0)
  const [busca, setBusca] = useState('')
  const { uid, pedirAcceso } = useSesion(); const avisar = useAviso(); const ir = useNavigate(); const { ocupado, correr } = useAccion()
  const mapa = useMemo(() => new Map((tomados ?? []).map(t => [t[0], t])), [tomados])
  const abierta = rifa.estado === 'activa'; const n = cifras(rifa.total)

  // Si alguien se adelantó mientras elegías, se quita de tu selección y se avisa.
  useEffect(() => {
    const perdidos = elegidos.filter(e => mapa.has(e))
    if (perdidos.length) { setElegidos(e => e.filter(x => !mapa.has(x))); if (!perdidos.every(p => mapa.get(p)![2])) avisar(`Se acaban de llevar el ${perdidos.map(p => placa(p, rifa.total)).join(', ')}.`, 'mal') }
  }, [mapa]) // eslint-disable-line

  const alternar = (x: number) => setElegidos(e => e.includes(x) ? e.filter(y => y !== x) : e.length >= rifa.max_por_cliente ? (avisar(`Máximo ${rifa.max_por_cliente} números por persona.`, 'mal'), e) : [...e, x])
  const buscado = busca.length === n && Number(busca) < rifa.total ? Number(busca) : null
  useEffect(() => { if (buscado !== null) setGrupo(Math.floor(buscado / 100)) }, [buscado])
  const agregar = (e: FormEvent) => { e.preventDefault(); if (buscado === null || !tomados) return
    if (mapa.has(buscado)) return
    if (!elegidos.includes(buscado)) alternar(buscado); setBusca('') }
  const azar = () => {
    const libres = Array.from({ length: rifa.total }, (_, i) => i).filter(i => !mapa.has(i) && !elegidos.includes(i))
    if (!libres.length) return avisar('No quedan números libres.', 'mal')
    const x = libres[crypto.getRandomValues(new Uint32Array(1))[0] % libres.length]; setGrupo(Math.floor(x / 100)); alternar(x)
  }
  const apartar = async (nums: number[]) => {
    const ok = await correr(() => rpc('apartar', { p_rifa: rifa.id, p_numeros: nums }), nums.length > 1 ? 'Números apartados a tu nombre.' : 'Número apartado a tu nombre.')
    if (ok) { setElegidos([]); ir('/mis-boletos', { state: { pagar: nums } }) } else await recargar()
  }
  const continuar = () => { const nums = [...elegidos]; if (uid) void apartar(nums); else pedirAcceso(() => void apartar(nums), true) }
  const desde = grupo * 100; const cuantos = Math.min(100, rifa.total - desde)

  return <section id="numeros" className="bg-senal">
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[22rem_1fr] lg:gap-16">
      <div>
        <h2 className="titular text-[clamp(3.4rem,9vw,6rem)]">¿Cuál es tu número?</h2>
        {abierta && <form onSubmit={agregar} className="mt-7 lg:sticky lg:top-8">
          <label htmlFor="busca" className="font-semibold">Escríbelo aquí</label>
          <input id="busca" value={busca} onChange={e => setBusca(e.target.value.replace(/\D/g, '').slice(0, n))} inputMode="numeric" autoComplete="off" placeholder={'0'.repeat(n)}
            className="num mt-2 block w-full rounded-xl border-[6px] border-asfalto bg-white px-2 text-center text-[clamp(5.5rem,26vw,8.5rem)] leading-[1.1] placeholder:text-[#c3c7cb] focus:outline-none focus-visible:ring-4 focus-visible:ring-white" />
          <p aria-live="polite" className="mt-3 min-h-7 text-lg font-semibold">{busca.length === n && buscado === null ? `Los números van hasta el ${rifa.total - 1}.` : buscado === null ? '' : !tomados ? 'Buscando…'
            : !mapa.has(buscado) ? `El ${busca} está libre.` : mapa.get(buscado)![2] ? `El ${busca} ya es tuyo.` : `El ${busca} ya tiene dueño. Prueba otro.`}</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button className="btn btn-negro" disabled={buscado === null || !tomados || mapa.has(buscado)}>Elegir este</button>
            <button type="button" className="btn btn-linea" onClick={azar} disabled={!tomados}><Shuffle className="size-5" />Al azar</button>
          </div></form>}
      </div>
      <div className="min-w-0">
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-3 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Centenas">
          {Array.from({ length: Math.ceil(rifa.total / 100) }, (_, g) => <button key={g} aria-pressed={g === grupo} onClick={() => setGrupo(g)}
            ref={el => { if (g === grupo && el?.parentElement) { const p = el.parentElement; if (el.offsetLeft < p.scrollLeft || el.offsetLeft + el.offsetWidth > p.scrollLeft + p.clientWidth) p.scrollLeft = el.offsetLeft - 60 } }}
            className={`num min-h-11 shrink-0 rounded-md px-3 text-xl transition-colors ${g === grupo ? 'bg-asfalto text-senal' : 'hover:bg-black/10'}`}>{placa(g * 100, rifa.total)}</button>)}
        </div>
        <ClickSpark className="!h-auto" sparkColor="#16181a" sparkSize={14} sparkRadius={38} sparkCount={10}><div className="grid grid-cols-5 gap-2 sm:grid-cols-10" aria-busy={!tomados}>
          {Array.from({ length: cuantos }, (_, i) => desde + i).map(x => {
            const t = mapa.get(x), sel = elegidos.includes(x)
            return <button key={x} disabled={!!t || !tomados || !abierta} aria-pressed={sel} aria-label={`${placa(x, rifa.total)}${t ? t[2] ? ', tuyo' : ', vendido' : ''}`} onClick={() => alternar(x)}
              className={`num min-h-12 rounded-md border-2 text-[1.45rem] leading-none transition-[background-color,color,transform] duration-150 ${t ? t[2] ? 'border-via bg-via text-white' : 'border-transparent bg-black/10 text-black/45 line-through decoration-2'
                : sel ? '-rotate-3 scale-105 border-asfalto bg-asfalto text-senal' : 'border-asfalto bg-white hover:-translate-y-0.5 disabled:opacity-60'}`}>{placa(x, rifa.total)}</button>
          })}
        </div></ClickSpark>
        <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-semibold">
          {[['bg-white border-asfalto', 'Libre'], ['bg-asfalto border-asfalto', 'Elegido'], ['bg-black/10 border-transparent', 'Ya tiene dueño'], ['bg-via border-via', 'Tuyo']].map(([c, t]) => <li key={t} className="flex items-center gap-2"><span className={`h-5 w-7 rounded-sm border-2 ${c}`} />{t}</li>)}
        </ul>
      </div>
    </div>
    <AnimatePresence>
      {elegidos.length > 0 && <motion.div initial={{ y: '110%' }} animate={{ y: 0 }} exit={{ y: '110%' }} transition={{ type: 'spring', damping: 26, stiffness: 260 }} className="fixed inset-x-0 bottom-0 z-40 bg-asfalto text-white shadow-[0_-8px_30px_rgb(0_0_0/.35)]">
        <div className="curvas h-2" />
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-4 pb-[max(.9rem,env(safe-area-inset-bottom))] pt-3 sm:flex-nowrap sm:px-8">
          <ul className="flex min-w-0 flex-1 basis-full gap-2 overflow-x-auto sm:basis-0">{elegidos.map(x => <li key={x}><button onClick={() => alternar(x)} aria-label={`Quitar el ${placa(x, rifa.total)}`} className="num flex min-h-11 items-center gap-1 rounded-md bg-white px-3 text-2xl text-asfalto">{placa(x, rifa.total)}<X className="size-4" /></button></li>)}</ul>
          <p className="num flex-1 text-3xl text-senal sm:flex-none">{dinero(elegidos.length * rifa.precio)}{rifa.tasa_bs && <span className="block text-base text-white">{bs(elegidos.length * rifa.precio, rifa.tasa_bs)}</span>}</p>
          <button className="btn btn-senal" onClick={continuar} disabled={ocupado}>{ocupado ? 'Apartando…' : elegidos.length > 1 ? `Apartar ${elegidos.length} números` : 'Apartar número'}</button>
        </div></motion.div>}
    </AnimatePresence>
  </section>
}

function Premio({ rifa }: { rifa: Rifa }) {
  return <section className="overflow-hidden bg-asfalto py-16 text-white sm:py-24">
    <div className="mx-auto max-w-7xl px-4 sm:px-8">
      <h2 className="titular text-[clamp(4rem,14vw,11rem)] text-senal">{CARRO}</h2>
      <p className="num mt-3 text-2xl sm:text-4xl">{rifa.premio}</p>
    </div>
    <ul tabIndex={0} aria-label="Fotos del premio" className="mt-9 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 [scrollbar-color:var(--color-senal)_transparent] sm:gap-5 sm:px-[max(2rem,calc((100vw-80rem)/2+2rem))]">
      {FOTOS.map(f => <li key={f.src} className="w-[74vw] max-w-[25rem] shrink-0 snap-center"><img src={f.src} alt={f.alt} width={1079} height={1920} loading="lazy" decoding="async" className="aspect-[4/5] w-full rounded-lg object-cover object-[50%_78%]" /></li>)}
    </ul></section>
}

/** El video solo corre mientras se ve, para no gastar datos ni batería. */
function Sonido() {
  const quieto = useReducedMotion(); const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current; if (!v || quieto) return
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause() }, { threshold: .25 })
    o.observe(v); return () => o.disconnect()
  }, [quieto])
  return <section className="overflow-hidden bg-[#0b0630] text-white">
    <div className="mx-auto grid max-w-7xl items-center gap-10 sm:px-8 md:grid-cols-[1fr_minmax(0,27rem)] md:gap-16 md:py-20">
      <div className="px-4 pt-14 sm:px-0 md:order-none md:pt-0">
        <h2 className="titular text-[clamp(4rem,11vw,9rem)]">Con todo y sonido</h2>
        <p className="mt-6 max-w-[36ch] text-xl sm:text-2xl">El equipo que ves en la maleta va incluido en el premio, con sus luces. Quien gane se lo lleva completo.</p>
        <a href="#numeros" className="btn btn-senal mt-8 !min-h-14 !px-8 !text-2xl">Elegir mi número</a>
      </div>
      <video ref={ref} src={VIDEO_SONIDO.src} poster={VIDEO_SONIDO.poster} width={576} height={1024} muted loop playsInline preload="none" aria-label="La maleta del carro se abre y muestra las cornetas encendidas con luces azules" className="aspect-[4/5] w-full object-cover object-[50%_40%] sm:rounded-lg" />
    </div></section>
}

function Detalles({ rifa }: { rifa: Rifa }) {
  return <section className="mx-auto max-w-7xl px-4 py-16 sm:px-8 sm:py-24">
    <div className="grid gap-14 lg:grid-cols-[1fr_1.2fr] lg:gap-24">
      <div>
        <h2 className="titular text-6xl sm:text-7xl">El sorteo</h2>
        <p className="num mt-6 text-4xl">{rifa.fecha_sorteo ? fecha(rifa.fecha_sorteo) : 'Fecha por anunciar'}</p>
        {rifa.loteria && <p className="mt-2 text-lg">{rifa.loteria}</p>}
        {rifa.descripcion && <p className="mt-5 max-w-[48ch] whitespace-pre-line text-gris">{rifa.descripcion}</p>}
      </div>
      <div>
        <h2 className="titular text-6xl sm:text-7xl">Cómo se paga</h2>
        <dl className="mt-6 divide-y-2 divide-asfalto border-y-2 border-asfalto">
          {[['Lo apartas', `El número queda a tu nombre al instante. Tienes ${rifa.horas_apartado} horas para enviar el primer pago; si no, vuelve a la venta.`],
            ['Pagas completo o abonas', `Puedes abonar desde ${dinero(rifa.abono_minimo)}, las veces que quieras, a cualquiera de tus números.`],
            ['Envías el comprobante', 'Subes la foto o el PDF en "Mis números". El organizador lo revisa y, cuando lo aprueba, ahí mismo te queda tu recibo.']].map(([t, d]) =>
            <div key={t} className="grid gap-1 py-5 sm:grid-cols-[13rem_1fr] sm:gap-6"><dt className="num text-2xl leading-tight">{t}</dt><dd>{d}</dd></div>)}
        </dl>
      </div>
    </div>
  </section>
}
