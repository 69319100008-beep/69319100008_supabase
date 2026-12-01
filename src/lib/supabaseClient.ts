import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, STORAGE_BUCKET_NAME } from '../../config.js';

// สำคัญ: ห้ามใช้ชื่อตัวแปรว่า supabase โดยเด็ดขาด ให้ใช้ dbClient เพื่อไม่ให้ซ้ำกับ Library หลัก
export const dbClient: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export function buildDbClient(customUrl?: string, customAnonKey?: string): SupabaseClient {
  const url = customUrl?.trim() || SUPABASE_URL;
  const key = customAnonKey?.trim() || SUPABASE_ANON_KEY;
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

export { SUPABASE_URL, SUPABASE_ANON_KEY, STORAGE_BUCKET_NAME };
