import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/plataforma/persistencia/esquema.ts",
  out: "/tmp/mig15",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL as string },
});
