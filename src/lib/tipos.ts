export interface Rifa { id: string; titulo: string; premio: string; descripcion: string; total: number; precio: number; abono_minimo: number; tasa_bs: number | null
  horas_apartado: number; max_por_cliente: number; fecha_sorteo: string | null; loteria: string; permiso: string; whatsapp: string; estado: 'borrador' | 'activa' | 'cerrada' | 'sorteada'; ganador: number | null; tomados: number }
/** [número, pagado, es mío] */
export type Tomado = [number, boolean, boolean]
export interface Perfil { id: string; nombre: string; telefono: string; cedula: string; correo: string; es_admin: boolean }
export interface Metodo { id: string; nombre: string; detalle: string; activo: boolean }
export interface MiBoleto { rifa_id: string; numero: number; precio: number; abonado: number; en_revision: number; vence: string | null; rifa: string; total: number; rifa_estado: Rifa['estado']; ganador: number | null }
export interface Pago { id: string; rifa_id: string; monto: number; metodo: string; referencia: string; comprobante: string | null; estado: 'pendiente' | 'aprobado' | 'rechazado'; motivo: string; origen: 'web' | 'panel'; creado: string; revisado: string | null; recibo: number | null; numeros: number[] | null; total: number; nombre: string; telefono: string; cedula: string }
export interface Boleto { numero: number; precio: number; abonado: number; en_revision: number; vence: string | null; origen: 'web' | 'panel'; creado: string; cliente_id: string; nombre: string; telefono: string; cedula: string }
export interface Cliente { id: string; nombre: string; telefono: string; cedula: string; correo: string; web: boolean; creado: string; boletos: number; abonado: number; debe: number }
export interface Evento { id: number; tipo: string; texto: string; leido: boolean; creado: string }
export interface Resumen { total: number; disponibles: number; pagados: number; abonados: number; apartados: number; por_cobrar: number; cobrado: number; en_revision: number; pagos_pendientes: number; sin_leer: number
  por_metodo: { metodo: string; monto: number; pagos: number }[]; por_dia: { dia: string; monto: number }[] }
export interface DatosRecibo { id: string; recibo: number; monto: number; metodo: string; fecha: string; nombre: string; rifa: string; premio: string; total: number; fecha_sorteo: string | null; loteria: string; permiso: string
  /** `vigente` es false si el número se liberó después; entonces no hay saldo. */
  numeros: { numero: number; monto: number; saldo: number | null; vigente: boolean }[] }
/** Tablas tal como están en la base. */
export interface Copia { fecha: string; rifas: Rifa[]; clientes: { id: string; nombre: string; telefono: string; cedula: string; correo: string; creado: string }[]
  boletos: { rifa_id: string; numero: number; cliente_id: string; precio: number; abonado: number; origen: string; creado: string }[]
  pagos: { id: string; rifa_id: string; cliente_id: string; monto: number; metodo: string; referencia: string; comprobante: string | null; estado: string; motivo: string; origen: string; creado: string; recibo: number | null }[]
  pago_boletos: { pago_id: string; numero: number; monto: number }[] }
