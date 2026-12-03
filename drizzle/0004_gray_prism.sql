CREATE TABLE "valoraciones" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "valoraciones_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"visualizacion_id" integer NOT NULL,
	"usuario_id" integer NOT NULL,
	"estrellas" smallint NOT NULL,
	"resena" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "valoraciones_una_por_persona" UNIQUE("visualizacion_id","usuario_id"),
	CONSTRAINT "estrellas_rango" CHECK ("valoraciones"."estrellas" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "visualizaciones" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "visualizaciones_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"titulo_id" integer NOT NULL,
	"fecha" date NOT NULL,
	"plataforma_id" integer NOT NULL,
	"grupo_id" integer,
	"registrado_por" integer NOT NULL,
	"temporada" smallint,
	"episodio" smallint,
	"idioma" varchar(10) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "episodio_requiere_temporada" CHECK ("visualizaciones"."episodio" IS NULL OR "visualizaciones"."temporada" IS NOT NULL),
	CONSTRAINT "temporada_positiva" CHECK ("visualizaciones"."temporada" IS NULL OR "visualizaciones"."temporada" >= 0),
	CONSTRAINT "episodio_positivo" CHECK ("visualizaciones"."episodio" IS NULL OR "visualizaciones"."episodio" >= 1)
);
--> statement-breakpoint
ALTER TABLE "valoraciones" ADD CONSTRAINT "valoraciones_visualizacion_id_visualizaciones_id_fk" FOREIGN KEY ("visualizacion_id") REFERENCES "public"."visualizaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "valoraciones" ADD CONSTRAINT "valoraciones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visualizaciones" ADD CONSTRAINT "visualizaciones_titulo_id_titulos_id_fk" FOREIGN KEY ("titulo_id") REFERENCES "public"."titulos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visualizaciones" ADD CONSTRAINT "visualizaciones_plataforma_id_plataformas_id_fk" FOREIGN KEY ("plataforma_id") REFERENCES "public"."plataformas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visualizaciones" ADD CONSTRAINT "visualizaciones_grupo_id_grupos_id_fk" FOREIGN KEY ("grupo_id") REFERENCES "public"."grupos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visualizaciones" ADD CONSTRAINT "visualizaciones_registrado_por_usuarios_id_fk" FOREIGN KEY ("registrado_por") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "visualizaciones_registrado_por_idx" ON "visualizaciones" USING btree ("registrado_por");--> statement-breakpoint
CREATE INDEX "visualizaciones_grupo_idx" ON "visualizaciones" USING btree ("grupo_id");