import { neon } from '@neondatabase/serverless';

export function db() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error('DATABASE_URL is not set');
  }

  return neon(url);
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' }
  });

export const error = (message: string, status: number) =>
  json({ error: message }, status);
