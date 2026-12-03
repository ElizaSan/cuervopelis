import crypto from 'node:crypto';
import { Router } from 'express';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../db/conexion.js';
import { grupos, miembrosGrupo, usuarios } from '../db/esquema.js';
import { requiereSesion } from '../middleware/autenticacion.js';

const router = Router();

const TIPOS_GRUPO = ['pareja', 'familia'];
const LIMITE_MIEMBROS = { pareja: 2, familia: 20 };
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LONGITUD_CODIGO = 8;

function generarCodigo() {
  let codigo = '';
  for (let i = 0; i < LONGITUD_CODIGO; i++) {
    codigo += ALFABETO[crypto.randomInt(ALFABETO.length)];
  }
  return codigo;
}

function normalizarCodigo(texto) {
  return String(texto ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function formatearCodigo(codigo) {
  return `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}

// Mis grupos, con sus miembros
router.get('/', requiereSesion, async (req, res) => {
  const misGrupos = await db
    .select({
      id: grupos.id,
      nombre: grupos.nombre,
      tipo: grupos.tipo,
      codigo: grupos.codigoInvitacion,
    })
    .from(miembrosGrupo)
    .innerJoin(grupos, eq(grupos.id, miembrosGrupo.grupoId))
    .where(eq(miembrosGrupo.usuarioId, req.usuario.id));

  if (misGrupos.length === 0) return res.json([]);

  const miembros = await db
    .select({
      grupoId: miembrosGrupo.grupoId,
      id: usuarios.id,
      nombre: usuarios.nombre,
      avatar: usuarios.avatar,
    })
    .from(miembrosGrupo)
    .innerJoin(usuarios, eq(usuarios.id, miembrosGrupo.usuarioId))
    .where(inArray(miembrosGrupo.grupoId, misGrupos.map((g) => g.id)));

  res.json(misGrupos.map((grupo) => ({
    ...grupo,
    codigo: formatearCodigo(grupo.codigo),
    miembros: miembros
      .filter((m) => m.grupoId === grupo.id)
      .map(({ grupoId, ...miembro }) => miembro),
  })));
});

// Crear un grupo
router.post('/', requiereSesion, async (req, res) => {
  const nombre = String(req.body?.nombre ?? '').trim();
  const tipo = req.body?.tipo;

  if (nombre.length < 1 || nombre.length > 100) {
    return res.status(400).json({ error: 'Escribe un nombre de hasta 100 caracteres' });
  }
  if (!TIPOS_GRUPO.includes(tipo)) {
    return res.status(400).json({ error: 'Tipo de grupo inválido' });
  }

  for (let intento = 0; intento < 5; intento++) {
    try {
      const grupo = await db.transaction(async (tx) => {
        const [nuevo] = await tx
          .insert(grupos)
          .values({ nombre, tipo, creadoPor: req.usuario.id, codigoInvitacion: generarCodigo() })
          .returning({ id: grupos.id });

        await tx.insert(miembrosGrupo).values({ grupoId: nuevo.id, usuarioId: req.usuario.id });
        return nuevo;
      });

      return res.status(201).json({ id: grupo.id });
    } catch (error) {
      if ((error.cause ?? error).code !== '23505') throw error;
    }
  }

  throw new Error('No se pudo generar un código de invitación único');
});

// Unirse con un código
router.post('/unirse', requiereSesion, async (req, res) => {
  const codigo = normalizarCodigo(req.body?.codigo);

  if (codigo.length !== LONGITUD_CODIGO) {
    return res.status(404).json({ error: 'Código inválido' });
  }

  const resultado = await db.transaction(async (tx) => {
    const [grupo] = await tx
      .select({ id: grupos.id, tipo: grupos.tipo })
      .from(grupos)
      .where(eq(grupos.codigoInvitacion, codigo))
      .for('update');

    if (!grupo) return { estado: 404, error: 'Código inválido' };

    const actuales = await tx
      .select({ usuarioId: miembrosGrupo.usuarioId })
      .from(miembrosGrupo)
      .where(eq(miembrosGrupo.grupoId, grupo.id));

    if (actuales.some((m) => m.usuarioId === req.usuario.id)) {
      return { estado: 409, error: 'Ya eres miembro de este grupo' };
    }
    if (actuales.length >= LIMITE_MIEMBROS[grupo.tipo]) {
      return { estado: 409, error: 'Este grupo ya está completo' };
    }

    await tx.insert(miembrosGrupo).values({ grupoId: grupo.id, usuarioId: req.usuario.id });
    return { estado: 201, id: grupo.id };
  });

  if (resultado.error) {
    return res.status(resultado.estado).json({ error: resultado.error });
  }
  res.status(201).json({ id: resultado.id });
});

export default router;