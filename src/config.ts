/** Nombre de los organizadores. También está en el <title> de index.html. */
export const MARCA = 'La rifa'

/** Video de la intro y la portada. Si es null se usa la carretera animada. */
export const VIDEO_INTRO: { ancho: string; vertical: string; posterAncho: string; posterVertical: string } | null = {
  ancho: '/media/intro-ancho.mp4', vertical: '/media/intro-vertical.mp4',
  posterAncho: '/media/intro-ancho.jpg', posterVertical: '/media/intro-vertical.jpg',
}

/** Fotos del premio. */
export const FOTOS = [
  { src: '/media/corsa-frente.jpg', alt: 'Corsa azul de frente en la carretera de montaña, con las luces encendidas' },
  { src: '/media/corsa-curva.jpg', alt: 'Corsa azul visto desde atrás tomando una curva' },
  { src: '/media/corsa-cerca.jpg', alt: 'Frente del Corsa de cerca, con los faros antiniebla azules' },
  { src: '/media/corsa-parque.jpg', alt: 'Corsa azul estacionado en un parque' },
  { src: '/media/corsa-atras.jpg', alt: 'Parte trasera del Corsa 1.6' },
]
