import { pgTable, pgEnum, primaryKey, unique, check, index, integer, smallint, varchar, text, date, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';



export const usuarios = pgTable('usuarios', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  nombre: varchar('nombre', { length: 100 }).notNull(),
  correo: varchar('correo', { length: 255 }).notNull().unique(),
  hashContrasena: text('hash_contrasena').notNull(),
  idiomaPredeterminado: varchar('idioma_predeterminado', { length: 10 }).notNull().default('es'),
  avatar: varchar('avatar', { length: 30 }).notNull().default('gato'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
});
export const tipoGrupo = pgEnum('tipo_grupo', ['pareja', 'familia']);

export const grupos = pgTable('grupos', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  nombre: varchar('nombre', { length: 100 }).notNull(),
  tipo: tipoGrupo('tipo').notNull(),
  codigoInvitacion: varchar('codigo_invitacion', { length: 8 }).notNull().unique(),
  creadoPor: integer('creado_por').notNull().references(() => usuarios.id),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const miembrosGrupo = pgTable('miembros_grupo', {
  grupoId: integer('grupo_id').notNull().references(() => grupos.id, { onDelete: 'cascade' }),
  usuarioId: integer('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
}, (tabla) => [
  primaryKey({ columns: [tabla.grupoId, tabla.usuarioId] }),
]);

export const plataformas = pgTable('plataformas', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  nombre: varchar('nombre', { length: 50 }).notNull().unique(),
});

export const tipoTitulo = pgEnum('tipo_titulo', ['pelicula', 'serie']);

export const titulos = pgTable('titulos', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  tmdbId: integer('tmdb_id').notNull(),
  tipo: tipoTitulo('tipo').notNull(),
  titulo: varchar('titulo', { length: 255 }).notNull(),
  posterPath: varchar('poster_path', { length: 255 }),
  anio: smallint('anio'),
}, (tabla) => [
  unique('titulos_tmdb_tipo_unico').on(tabla.tmdbId, tabla.tipo),
]);

export const visualizaciones = pgTable('visualizaciones', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  tituloId: integer('titulo_id').notNull().references(() => titulos.id),
  fecha: date('fecha').notNull(),
  plataformaId: integer('plataforma_id').notNull().references(() => plataformas.id),
  grupoId: integer('grupo_id').references(() => grupos.id, { onDelete: 'set null' }),
  registradoPor: integer('registrado_por').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  temporada: smallint('temporada'),
  episodio: smallint('episodio'),
  episodioFin: smallint('episodio_fin'),
  idioma: varchar('idioma', { length: 10 }).notNull(),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
}, (tabla) => [
  check('episodio_requiere_temporada', sql`${tabla.episodio} IS NULL OR ${tabla.temporada} IS NOT NULL`),
  check('temporada_positiva', sql`${tabla.temporada} IS NULL OR ${tabla.temporada} >= 0`),
  check('episodio_positivo', sql`${tabla.episodio} IS NULL OR ${tabla.episodio} >= 1`),
  check('rango_episodios_valido', sql`${tabla.episodioFin} IS NULL OR (${tabla.episodio} IS NOT NULL AND ${tabla.episodioFin} > ${tabla.episodio})`),
  index('visualizaciones_registrado_por_idx').on(tabla.registradoPor),
  index('visualizaciones_grupo_idx').on(tabla.grupoId),
]);

export const valoraciones = pgTable('valoraciones', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  visualizacionId: integer('visualizacion_id').notNull().references(() => visualizaciones.id, { onDelete: 'cascade' }),
  usuarioId: integer('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  estrellas: smallint('estrellas').notNull(),
  resena: text('resena'),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
}, (tabla) => [
  unique('valoraciones_una_por_persona').on(tabla.visualizacionId, tabla.usuarioId),
  check('estrellas_rango', sql`${tabla.estrellas} BETWEEN 1 AND 5`),
]);

export const sesiones = pgTable('sesiones', {
  id: varchar('id', { length: 64 }).primaryKey(),
  usuarioId: integer('usuario_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  expiraEn: timestamp('expira_en', { withTimezone: true }).notNull(),
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull().defaultNow(),
}, (tabla) => [
  index('sesiones_usuario_idx').on(tabla.usuarioId),
]);