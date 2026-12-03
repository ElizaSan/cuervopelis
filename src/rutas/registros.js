import { Router } from 'express';
import { and, or, eq, desc, inArray } from 'drizzle-orm';
import { db } from '../db/conexion.js';
import { requiereSesion } from '../middleware/autenticacion.js';
import { obtenerDetallesTmdb } from '../servicios/tmdb.js';
import { CODIGOS_IDIOMA } from '../servicios/catalogos.js';
import { titulos, visualizaciones, valoraciones, plataformas, grupos, miembrosGrupo, usuarios } from '../db/esquema.js';

const router = Router();

const TIPOS = ['pelicula', 'serie'];

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

function esEnteroPositivo(valor) {
  return Number.isInteger(valor) && valor > 0;
}

function fechaValida(texto) {
  if (typeof texto !== 'string' || !FORMATO_FECHA.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
}

function validarValoracion(body) {
  const { estrellas } = body ?? {};
  const resena = typeof body?.resena === 'string' ? body.resena.trim() : '';

  if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) {
    return { error: 'La calificación debe ser de 1 a 5 estrellas' };
  }
  if (resena.length > 2000) return { error: 'La reseña puede tener hasta 2000 caracteres' };

  return { datos: { estrellas, resena: resena || null } };
}

function validarRegistro(body, tipo) {
  const { fecha, plataformaId, idioma } = body ?? {};
  const grupoId = body?.grupoId ?? null;
  const temporada = body?.temporada ?? null;
  const episodio = body?.episodio ?? null;
  const episodioFin = body?.episodioFin ?? null;

  if (!fechaValida(fecha)) return { error: 'Fecha inválida' };
  if (!esEnteroPositivo(plataformaId)) return { error: 'Plataforma inválida' };
  if (!CODIGOS_IDIOMA.includes(idioma)) return { error: 'Idioma inválido' };
  if (grupoId !== null && !esEnteroPositivo(grupoId)) return { error: 'Grupo inválido' };
  if (tipo === 'pelicula' && (temporada !== null || episodio !== null || episodioFin !== null)) {
    return { error: 'Las películas no tienen temporadas ni episodios' };
  }
  if (temporada !== null && (!Number.isInteger(temporada) || temporada < 0 || temporada > 500)) {
    return { error: 'Temporada inválida' };
  }
  if (episodio !== null && (!Number.isInteger(episodio) || episodio < 1 || episodio > 10000)) {
    return { error: 'Episodio inválido' };
  }
  if (episodio !== null && temporada === null) {
    return { error: 'Elige la temporada del episodio' };
  }
  if (episodioFin !== null) {
    if (!Number.isInteger(episodioFin) || episodioFin > 10000) {
      return { error: 'Rango de episodios inválido' };
    }
    if (episodio === null || episodioFin <= episodio) {
      return { error: 'El último episodio debe ser mayor que el primero' };
    }
  }

  const valoracion = validarValoracion(body);
  if (valoracion.error) return valoracion;

  return { datos: { fecha, plataformaId, idioma, grupoId, temporada, episodio, episodioFin, ...valoracion.datos } };
}

function datosVisualizacion(datos) {
  return {
    fecha: datos.fecha,
    plataformaId: datos.plataformaId,
    idioma: datos.idioma,
    grupoId: datos.grupoId,
    temporada: datos.temporada,
    episodio: datos.episodio,
    episodioFin: datos.episodioFin,
  };
}

async function esMiembro(grupoId, usuarioId) {
  const [fila] = await db
    .select({ grupoId: miembrosGrupo.grupoId })
    .from(miembrosGrupo)
    .where(and(eq(miembrosGrupo.grupoId, grupoId), eq(miembrosGrupo.usuarioId, usuarioId)));
  return Boolean(fila);
}

function puedeVer(usuarioId) {
  const misGrupos = db
    .select({ id: miembrosGrupo.grupoId })
    .from(miembrosGrupo)
    .where(eq(miembrosGrupo.usuarioId, usuarioId));

  return or(
    eq(visualizaciones.registradoPor, usuarioId),
    inArray(visualizaciones.grupoId, misGrupos),
  );
}

async function obtenerOCrearTitulo(tmdbId, tipo) {
  const buscar = () =>
    db.select({ id: titulos.id })
      .from(titulos)
      .where(and(eq(titulos.tmdbId, tmdbId), eq(titulos.tipo, tipo)));

  let [titulo] = await buscar();
  if (titulo) return titulo.id;

  const detalles = await obtenerDetallesTmdb(tmdbId, tipo);
  if (!detalles) return null;

  await db.insert(titulos).values(detalles).onConflictDoNothing();
  [titulo] = await buscar();
  return titulo.id;
}

router.post('/', requiereSesion, async (req, res) => {
  const { tmdbId, tipo } = req.body ?? {};

  if (!esEnteroPositivo(tmdbId) || !TIPOS.includes(tipo)) {
    return res.status(400).json({ error: 'Título inválido' });
  }

  const { error, datos } = validarRegistro(req.body);
  if (error) return res.status(400).json({ error });

  if (datos.grupoId && !(await esMiembro(datos.grupoId, req.usuario.id))) {
    return res.status(400).json({ error: 'Grupo inválido' });
  }

  
  

  const tituloId = await obtenerOCrearTitulo(tmdbId, tipo);
  if (!tituloId) {
    return res.status(400).json({ error: 'No se encontró el título en TMDB' });
  }

  try {
    const id = await db.transaction(async (tx) => {
      const [visualizacion] = await tx
        .insert(visualizaciones)
        .values({ tituloId, ...datosVisualizacion(datos), registradoPor: req.usuario.id })
        .returning({ id: visualizaciones.id });

      await tx.insert(valoraciones).values({
        visualizacionId: visualizacion.id,
        usuarioId: req.usuario.id,
        estrellas: datos.estrellas,
        resena: datos.resena,
      });

      return visualizacion.id;
    });

    res.status(201).json({ id });
  } catch (error) {
    if ((error.cause ?? error).code === '23503') {
      return res.status(400).json({ error: 'Plataforma inválida' });
    }
    throw error;
  }
});

router.get('/', requiereSesion, async (req, res) => {
  const condiciones = [puedeVer(req.usuario.id)];

  const tmdbId = Number(req.query.tmdbId);
  const tipo = req.query.tipo;
  if (esEnteroPositivo(tmdbId) && TIPOS.includes(tipo)) {
    condiciones.push(eq(titulos.tmdbId, tmdbId), eq(titulos.tipo, tipo));
  }

  const lista = await db
    .select({
      id: visualizaciones.id,
      plataformaId: visualizaciones.plataformaId,
      grupoId: visualizaciones.grupoId,
      grupo: grupos.nombre,
      registradoPor: visualizaciones.registradoPor,
      tmdbId: titulos.tmdbId,
      fecha: visualizaciones.fecha,
      idioma: visualizaciones.idioma,
      temporada: visualizaciones.temporada,
      episodio: visualizaciones.episodio,
      episodioFin: visualizaciones.episodioFin,
      titulo: titulos.titulo,
      tipo: titulos.tipo,
      anio: titulos.anio,
      posterPath: titulos.posterPath,
      plataforma: plataformas.nombre,
      estrellas: valoraciones.estrellas,
      resena: valoraciones.resena,
    })
    .from(visualizaciones)
    .innerJoin(titulos, eq(titulos.id, visualizaciones.tituloId))
    .innerJoin(plataformas, eq(plataformas.id, visualizaciones.plataformaId))
    .leftJoin(grupos, eq(grupos.id, visualizaciones.grupoId))
    .leftJoin(
      valoraciones,
      and(
        eq(valoraciones.visualizacionId, visualizaciones.id),
        eq(valoraciones.usuarioId, req.usuario.id),
      ),
    )
    .where(and(...condiciones))
    .orderBy(desc(visualizaciones.fecha), desc(visualizaciones.id))
    .limit(100);

    if (lista.length === 0) return res.json([]);

  const todas = await db
    .select({
      visualizacionId: valoraciones.visualizacionId,
      usuarioId: usuarios.id,
      nombre: usuarios.nombre,
      avatar: usuarios.avatar,
      estrellas: valoraciones.estrellas,
      resena: valoraciones.resena,
    })
    .from(valoraciones)
    .innerJoin(usuarios, eq(usuarios.id, valoraciones.usuarioId))
    .where(inArray(valoraciones.visualizacionId, lista.map((r) => r.id)));

  res.json(lista.map((registro) => ({
    ...registro,
    esMio: registro.registradoPor === req.usuario.id,
    valoraciones: todas
      .filter((v) => v.visualizacionId === registro.id)
      .map(({ visualizacionId, ...valoracion }) => valoracion),
  })));
});

router.patch('/:id', requiereSesion, async (req, res) => {
  const id = Number(req.params.id);
  if (!esEnteroPositivo(id)) {
    return res.status(404).json({ error: 'Registro no encontrado' });
  }

  const [actual] = await db
    .select({ tipo: titulos.tipo })
    .from(visualizaciones)
    .innerJoin(titulos, eq(titulos.id, visualizaciones.tituloId))
    .where(and(eq(visualizaciones.id, id), eq(visualizaciones.registradoPor, req.usuario.id)));

  if (!actual) {
    return res.status(404).json({ error: 'Registro no encontrado' });
  }

  const { error, datos } = validarRegistro(req.body, actual.tipo);
  if (error) return res.status(400).json({ error });

  if (datos.grupoId && !(await esMiembro(datos.grupoId, req.usuario.id))) {
    return res.status(400).json({ error: 'Grupo inválido' });
  }

  try {
    const encontrado = await db.transaction(async (tx) => {
      const [visualizacion] = await tx
        .update(visualizaciones)
        .set(datosVisualizacion(datos))
        .where(and(eq(visualizaciones.id, id), eq(visualizaciones.registradoPor, req.usuario.id)))
        .returning({ id: visualizaciones.id });

      if (!visualizacion) return false;

      await tx
        .insert(valoraciones)
        .values({ visualizacionId: id, usuarioId: req.usuario.id, estrellas: datos.estrellas, resena: datos.resena })
        .onConflictDoUpdate({
          target: [valoraciones.visualizacionId, valoraciones.usuarioId],
          set: { estrellas: datos.estrellas, resena: datos.resena },
        });

      return true;
    });

    if (!encontrado) {
      return res.status(404).json({ error: 'Registro no encontrado' });
    }
    res.status(204).end();
  } catch (error) {
    if ((error.cause ?? error).code === '23503') {
      return res.status(400).json({ error: 'Plataforma inválida' });
    }
    throw error;
  }
});

router.delete('/:id', requiereSesion, async (req, res) => {
  const id = Number(req.params.id);
  if (!esEnteroPositivo(id)) {
    return res.status(404).json({ error: 'Registro no encontrado' });
  }

  const borrados = await db
    .delete(visualizaciones)
    .where(and(eq(visualizaciones.id, id), eq(visualizaciones.registradoPor, req.usuario.id)))
    .returning({ id: visualizaciones.id });

  if (borrados.length === 0) {
    return res.status(404).json({ error: 'Registro no encontrado' });
  }
  res.status(204).end();
});

router.put('/:id/valoracion', requiereSesion, async (req, res) => {
  const id = Number(req.params.id);
  if (!esEnteroPositivo(id)) {
    return res.status(404).json({ error: 'Registro no encontrado' });
  }

  const { error, datos } = validarValoracion(req.body);
  if (error) return res.status(400).json({ error });

  const [visualizacion] = await db
    .select({ id: visualizaciones.id })
    .from(visualizaciones)
    .where(and(eq(visualizaciones.id, id), puedeVer(req.usuario.id)));

  if (!visualizacion) {
    return res.status(404).json({ error: 'Registro no encontrado' });
  }

  await db
    .insert(valoraciones)
    .values({ visualizacionId: id, usuarioId: req.usuario.id, ...datos })
    .onConflictDoUpdate({
      target: [valoraciones.visualizacionId, valoraciones.usuarioId],
      set: datos,
    });

  res.status(204).end();
});

export default router;