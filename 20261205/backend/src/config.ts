import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const databaseUrl = process.env.DATABASE_URL;
const secret = process.env.JWT_SECRET;

if (!databaseUrl) {
  throw new Error('DATABASE_URL não configurada.');
}

if (!secret) {
  throw new Error('JWT_SECRET não configurada.');
}

export const pool = new Pool({
  connectionString: databaseUrl,
});

export const jwtSecret = secret;