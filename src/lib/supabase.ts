import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

const PLACEHOLDER_URL = 'https://placeholder-url.supabase.co';
const isRealUrl = supabaseUrl && supabaseUrl !== PLACEHOLDER_URL && supabaseUrl.includes('.supabase.co');
const isRealKey = supabaseAnonKey && supabaseAnonKey !== 'placeholder-key';

export const isSupabaseConfigured = !!(isRealUrl && isRealKey);

let supabaseClient: ReturnType<typeof createClient> | null = null;

export function getSupabase() {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
  }
  return supabaseClient;
}
