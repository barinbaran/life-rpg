import { createClient } from "@supabase/supabase-js";

// Herkese açık (anon) anahtar; veriye erişimi tablodaki RLS kuralları sınırlar.
const URL = "https://xtekvfwgjbxlkpexgerd.supabase.co";
const KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh0ZWt2ZndnamJ4bGtwZXhnZXJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3ODU2NzMsImV4cCI6MjA5NTM2MTY3M30.y7KeVbljxuCwVIi0zC6VOWYZ9mGGhWvYmrazP_apKRg";

export const sb = typeof window !== "undefined"
  ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "finans_auth" } })
  : null;

const TABLE = "finans_state";

export async function signIn(email, password) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email, password) {
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
  if (error) throw error;
  return { needsConfirm: !data.session };
}

export const signOut = () => sb.auth.signOut();

export async function pull(userId) {
  const { data, error } = await sb.from(TABLE).select("data").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data?.data || null;
}

export async function push(userId, state) {
  const { error } = await sb.from(TABLE).upsert({ user_id: userId, data: state, updated_at: new Date().toISOString() });
  if (error) throw error;
}

// Hata mesajlarını Türkçeleştir.
export function errText(e) {
  const m = String(e?.message || e || "");
  if (/Invalid login credentials/i.test(m)) return "E-posta ya da şifre yanlış";
  if (/Email not confirmed/i.test(m)) return "Önce e-postandaki onay bağlantısına bas";
  if (/already registered/i.test(m)) return "Bu e-postayla hesap var, giriş yap";
  if (/Password should be/i.test(m)) return "Şifre en az 6 karakter olmalı";
  if (/relation .* does not exist|finans_state/i.test(m)) return "Eşitleme tablosu henüz kurulmamış";
  if (/Signups not allowed/i.test(m)) return "Yeni hesap açma kapalı";
  if (/Failed to fetch|NetworkError/i.test(m)) return "İnternet yok, sonra tekrar dener";
  return m || "Bilinmeyen hata";
}
