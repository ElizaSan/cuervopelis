ALTER TABLE "grupos" ADD COLUMN "codigo_invitacion" varchar(8) NOT NULL;--> statement-breakpoint
ALTER TABLE "grupos" ADD CONSTRAINT "grupos_codigo_invitacion_unique" UNIQUE("codigo_invitacion");