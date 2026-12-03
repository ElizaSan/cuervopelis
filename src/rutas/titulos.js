import { Router } from 'express';
import { consultarTmdb } from '../servicios/tmdb.js';
import { requiereSesion } from '../middleware/autenticacion.js';

const router = Router();

const TIPOS = { movie: 'pelicula', tv: 'serie' };

router.get('/buscar', requiereSesion, async (req, res) => {
  const texto = String(req.query.q ?? '').trim();

  if (texto.length < 2 || texto.length > 100) {
    return res.status(400).json({ error: 'La búsqueda debe tener entre 2 y 100 caracteres' });
  }

  const url = new URL('https://api.themoviedb.org/3/search/multi');
  url.searchParams.set('query', texto);
  url.searchParams.set('language', 'es-MX');
  url.searchParams.set('include_adult', 'false');

  const respuesta = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}` },
  });

  if (!respuesta.ok) {
    return res.status(502).json({ error: 'No se pudo consultar TMDB' });
  }

  const datos = await respuesta.json();

  const resultados = datos.results
    .filter((r) => r.media_type in TIPOS)
    .map((r) => ({
      tmdbId: r.id,
      tipo: TIPOS[r.media_type],
      titulo: r.title ?? r.name,
      anio: Number((r.release_date ?? r.first_air_date)?.slice(0, 4)) || null,
      posterPath: r.poster_path,
    }));

  res.json(resultados);
});

router.get('/serie/:tmdbId/temporadas', requiereSesion, async (req, res) => {
  const tmdbId = Number(req.params.tmdbId);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    return res.status(404).json({ error: 'Serie no encontrada' });
  }

  const datos = await consultarTmdb(`/tv/${tmdbId}`, { language: 'es-MX' });
  if (!datos) {
    return res.status(404).json({ error: 'Serie no encontrada' });
  }

  const temporadas = (datos.seasons ?? [])
    .filter((t) => t.episode_count > 0)
    .map((t) => ({
      numero: t.season_number,
      nombre: t.name,
      episodios: t.episode_count,
    }));

  res.json(temporadas);
});

export default router;