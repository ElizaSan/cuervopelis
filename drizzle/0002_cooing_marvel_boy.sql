CREATE TYPE "public"."tipo_titulo" AS ENUM('pelicula', 'serie');--> statement-breakpoint
CREATE TABLE "plataformas" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "plataformas_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" varchar(50) NOT NULL,
	CONSTRAINT "plataformas_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "titulos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "titulos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tmdb_id" integer NOT NULL,
	"tipo" "tipo_titulo" NOT NULL,
	"titulo" varchar(255) NOT NULL,
	"poster_path" varchar(255),
	"anio" smallint,
	CONSTRAINT "titulos_tmdb_tipo_unico" UNIQUE("tmdb_id","tipo")
);
