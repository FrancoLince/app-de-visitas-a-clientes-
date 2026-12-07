export const SUPABASE_URL = "https://kdosuyahfcdxtrsygydh.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_ODVkKt0wYxHkKUd7vfrHkw_-Buom2uc";

export const COORDS_DEFAULT = {
  lat: -31.5375,
  lng: -68.5364,
  zoom: 14,
};

export const isSupabaseConfigured = () =>
  !SUPABASE_URL.includes("TU-PROYECTO") &&
  !SUPABASE_ANON_KEY.includes("TU_CLAVE");