import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/conexion.js';
import { usuarios } from '../db/esquema.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { IDIOMAS, AVATARES, CODIGOS_IDIOMA, CLAVES_AVATAR } from '../servicios/catalogos.js';

const router = Router();

router.get('/opciones', (req, res) => {
  res.json({ idiomas: IDIOMAS, avatares: AVATARES });
});

router.patch('/', requiereSesion, async (req, res) => {
  const nombre = String(req.body?.nombre ?? '').trim();
  const { idiomaPredeterminado, avatar } = req.body ?? {};

  if (nombre.length < 1 || nombre.length > 100) {
    return res.status(400).json({ error: 'Escribe un nombre de hasta 100 caracteres' });
  }
  if (!CODIGOS_IDIOMA.includes(idiomaPredeterminado)) {
    return res.status(400).json({ error: 'Idioma inválido' });
  }
  if (!CLAVES_AVATAR.includes(avatar)) {
    return res.status(400).json({ error: 'Avatar inválido' });
  }

  await db
    .update(usuarios)
    .set({ nombre, idiomaPredeterminado, avatar })
    .where(eq(usuarios.id, req.usuario.id));

  res.status(204).end();
});

export default router;