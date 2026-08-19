import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const env = {
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: process.env.JWT_SECRET ?? 'troque-este-segredo',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databasePath: path.resolve(
    __dirname,
    '..',
    '..',
    process.env.DATABASE_PATH ?? './data/pizzaflow.sqlite',
  ),
  seedOnStart: (process.env.SEED_ON_START ?? 'true') === 'true',
} as const;
