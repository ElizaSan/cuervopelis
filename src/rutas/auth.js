import { Router } from 'express';
import argon2 from 'argon2';
import { eq } from 'drizzle-orm';
import { leerCookie } from '../middleware/autenticacion.js';
import { db } from '../db/conexion.js';
import { usuarios } from '../db/esquema.js';
import { crearSesion, NOMBRE_COOKIE, opcionesCookie } from '../servicios/sesiones.js';

const router = Router();

const FORMATO_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HASH_FALSO = await argon2.hash('valor-solo-para-igualar-tiempos');

router.post('/registro', async (req, res) => {
  const nombre = String(req.body?.nombre ?? '').trim();
  const correo = String(req.body?.correo ?? '').trim().toLowerCase();
  const contrasena = String(req.body?.contrasena ?? '');

  if (nombre.length < 1 || nombre.length > 100) {
    return res.status(400).json({ error: 'Escribe un nombre de hasta 100 caracteres' });
  }
  if (correo.length > 255 || !FORMATO_CORREO.test(correo)) {
    return res.status(400).json({ error: 'Escribe un correo válido' });
  }
  if (contrasena.length < 12 || contrasena.length > 128) {
    return res.status(400).json({ error: 'La contraseña debe tener entre 12 y 128 caracteres' });
  }

  const hashContrasena = await argon2.hash(contrasena);

  let usuario;
  try {
    [usuario] = await db
      .insert(usuarios)
      .values({ nombre, correo, hashContrasena })
      .returning({ id: usuarios.id });
  } catch (error) {
    if ((error.cause ?? error).code === '23505') {
      return res.status(409).json({ error: 'Ese correo ya está registrado' });
    }
    throw error;
  }

  const { token, expiraEn } = await crearSesion(usuario.id);
  res.cookie(NOMBRE_COOKIE, token, opcionesCookie(expiraEn));
  res.status(201).json({ id: usuario.id, nombre });
});

router.post('/entrar', async (req, res) => {
  const correo = String(req.body?.correo ?? '').trim().toLowerCase();
  const contrasena = String(req.body?.contrasena ?? '');

  if (!correo || !contrasena || contrasena.length > 128) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
  }

  const [usuario] = await db
    .select({ id: usuarios.id, hashContrasena: usuarios.hashContrasena })
    .from(usuarios)
    .where(eq(usuarios.correo, correo));

  const valida = await argon2.verify(usuario?.hashContrasena ?? HASH_FALSO, contrasena);

  if (!usuario || !valida) {
    return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
  }

  const { token, expiraEn } = await crearSesion(usuario.id);
  res.cookie(NOMBRE_COOKIE, token, opcionesCookie(expiraEn));
  res.status(204).end();
});

router.post('/salir', async (req, res) => {
  const token = leerCookie(req, NOMBRE_COOKIE);
  if (token) await borrarSesion(token);
  res.clearCookie(NOMBRE_COOKIE, opcionesCookie());
  res.status(204).end();
});

router.get('/yo', (req, res) => {
  if (!req.usuario) {
    return res.status(401).json({ error: 'Sin sesión' });
  }
  res.json(req.usuario);
});

export default router;

