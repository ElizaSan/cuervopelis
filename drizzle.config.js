import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/esquema.js',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL_ADMIN,
  },
});