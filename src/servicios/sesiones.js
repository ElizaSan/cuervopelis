import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../db/conexion.js';
import { sesiones, usuarios } from '../db/esquema.js';


const DURACION_MS = 30 * 24 * 60 * 60 * 1000; // 30 días
export const NOMBRE_COOKIE = 'sesion';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function crearSesion(usuarioId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiraEn = new Date(Date.now() + DURACION_MS);
  await db.insert(sesiones).values({ id: hashToken(token), usuarioId, expiraEn });
  return { token, expiraEn };
}

export async function validarSesion(token) {
  const [fila] = await db
    .select({
      id: usuarios.id,
      nombre: usuarios.nombre,
      correo: usuarios.correo,
      idiomaPredeterminado: usuarios.idiomaPredeterminado,
      avatar: usuarios.avatar,
      expiraEn: sesiones.expiraEn,
    })
    .from(sesiones)
    .innerJoin(usuarios, eq(sesiones.usuarioId, usuarios.id))
    .where(eq(sesiones.id, hashToken(token)));

  if (!fila) return null;

  if (fila.expiraEn < new Date()) {
    await borrarSesion(token);
    return null;
  }

  const { expiraEn, ...usuario } = fila;
  return usuario;
}

export async function borrarSesion(token) {
  await db.delete(sesiones).where(eq(sesiones.id, hashToken(token)));
}

export function opcionesCookie(expiraEn) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiraEn,
  };
}