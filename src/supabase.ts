import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  if (!supabase) {
    throw new Error('Supabase is not configured');
  }

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!session) throw new Error('Authentication required');

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${session.access_token}`);
  const response = await fetch(input, { ...init, headers });
  if (response.status === 401) {
    await supabase.auth.signOut();
    throw new Error('Authentication expired');
  }
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
  return response;
}
