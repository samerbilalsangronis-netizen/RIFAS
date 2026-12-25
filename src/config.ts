const m = import.meta.env.BASE_URL + 'media/'

/** Nombre de los organizadores. También está en el <title> de index.html. */
export const MARCA = 'La rifa'

/** Video de la intro y la portada. Si es null se usa la carretera animada. */
export const VIDEO_INTRO: { ancho: string; vertical: string; posterAncho: string; posterVertical: string } | null = {
  ancho: m + 'intro-ancho.mp4', vertical: m + 'intro-vertical.mp4',
  posterAncho: m + 'intro-ancho.jpg', posterVertical: m + 'intro-vertical.jpg',
}

/** Video del sonido en la maleta. Sin personas a propósito. */
export const VIDEO_SONIDO = { src: m + 'sonido.mp4', poster: m + 'sonido.jpg' }

/** Así se llama el carro. */
export const CARRO = 'El Bandolero'

/** Fotos del premio. */
export const FOTOS = [
  { src: m + 'corsa-frente.jpg', alt: 'Corsa azul de frente en la carretera de montaña, con las luces encendidas' },
  { src: m + 'corsa-curva.jpg', alt: 'Corsa azul visto desde atrás tomando una curva' },
  { src: m + 'corsa-cerca.jpg', alt: 'Frente del Corsa de cerca, con los faros antiniebla azules' },
  { src: m + 'corsa-parque.jpg', alt: 'Corsa azul estacionado en un parque' },
  { src: m + 'corsa-atras.jpg', alt: 'Parte trasera del Corsa 1.6' },
]
