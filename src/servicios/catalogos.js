export const IDIOMAS = [
  { codigo: 'es', nombre: 'Español' },
  { codigo: 'en', nombre: 'Inglés' },
  { codigo: 'ja', nombre: 'Japonés' },
  { codigo: 'ko', nombre: 'Coreano' },
  { codigo: 'fr', nombre: 'Francés' },
  { codigo: 'pt', nombre: 'Portugués' },
  { codigo: 'it', nombre: 'Italiano' },
  { codigo: 'de', nombre: 'Alemán' },
];

export const AVATARES = [
  { clave: 'gato', emoji: '🐱', color: '#f5c518' },
  { clave: 'perro', emoji: '🐶', color: '#4dabf7' },
  { clave: 'zorro', emoji: '🦊', color: '#ff922b' },
  { clave: 'panda', emoji: '🐼', color: '#51cf66' },
  { clave: 'buho', emoji: '🦉', color: '#cc5de8' },
  { clave: 'pulpo', emoji: '🐙', color: '#ff6b6b' },
];

export const CODIGOS_IDIOMA = IDIOMAS.map((idioma) => idioma.codigo);
export const CLAVES_AVATAR = AVATARES.map((avatar) => avatar.clave);