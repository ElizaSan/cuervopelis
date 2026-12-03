import { validarSesion, NOMBRE_COOKIE } from '../servicios/sesiones.js';

export function leerCookie(req, nombre) {
  const cookies = req.headers.cookie?.split('; ') ?? [];
  for (const cookie of cookies) {
    const [clave, ...valor] = cookie.split('=');
    if (clave === nombre) return valor.join('=');
  }
  return null;
}

export async function cargarUsuario(req, res, next) {
  const token = leerCookie(req, NOMBRE_COOKIE);
  req.usuario = token ? await validarSesion(token) : null;
  next();
}

export function requiereSesion(req, res, next) {
  if (!req.usuario) {
    return res.status(401).json({ error: 'Inicia sesión para continuar' });
  }
  next();
}