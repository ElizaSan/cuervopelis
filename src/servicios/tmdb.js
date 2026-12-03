const BASE = 'https://api.themoviedb.org/3';

export async function consultarTmdb(ruta, parametros = {}) {
  const url = new URL(BASE + ruta);
  for (const [clave, valor] of Object.entries(parametros)) {
    url.searchParams.set(clave, valor);
  }

  const respuesta = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}` },
  });

  if (respuesta.status === 404) return null;
  if (!respuesta.ok) throw new Error(`TMDB respondió ${respuesta.status}`);
  return respuesta.json();
}

export async function obtenerDetallesTmdb(tmdbId, tipo) {
  const ruta = `/${tipo === 'serie' ? 'tv' : 'movie'}/${tmdbId}`;
  const datos = await consultarTmdb(ruta, { language: 'es-MX' });
  if (!datos) return null;

  return {
    tmdbId,
    tipo,
    titulo: datos.title ?? datos.name,
    posterPath: datos.poster_path,
    anio: Number((datos.release_date ?? datos.first_air_date)?.slice(0, 4)) || null,
  };
}