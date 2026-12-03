import express from 'express';
import { db } from './db/conexion.js';
import { plataformas } from './db/esquema.js';
import titulosRouter from './rutas/titulos.js';
import authRouter from './rutas/auth.js';
import registrosRouter from './rutas/registros.js';
import perfilRouter from './rutas/perfil.js';
import gruposRouter from './rutas/grupos.js';
import { cargarUsuario } from './middleware/autenticacion.js';

const app = express();
const PUERTO = process.env.PUERTO ?? 3000;

app.use(express.json());
app.use(express.static('public'));
app.use(cargarUsuario);
app.use('/api/titulos', titulosRouter);
app.use('/api/auth', authRouter);
app.use('/api/registros', registrosRouter);
app.use('/api/perfil', perfilRouter);
app.use('/api/grupos', gruposRouter);

app.get('/api/plataformas', async (req, res) => {
  const lista = await db.select().from(plataformas).orderBy(plataformas.id);
  res.json(lista);
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PUERTO, '127.0.0.1', () => {
  console.log(`Servidor en http://localhost:${PUERTO}`);
});