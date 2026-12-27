/*
 * Databas för fliken Deltagare.
 * Ange värdena i en .env-fil (se .env.example) och kör supabase/schema.sql i Supabase.
 */
export const GROUP_CODE = 'FORM30';

export const SUPABASE_URL: string = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '');
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';
