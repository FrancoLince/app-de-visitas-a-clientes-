export const SUPABASE_URL = "https://TU-PROYECTO.supabase.co";
export const SUPABASE_ANON_KEY = "TU_SUPABASE_ANON_KEY";

export const COORDS_DEFAULT = {
  lat: -31.5375,
  lng: -68.5364,
  zoom: 14,
};

export const isSupabaseConfigured = () =>
  !SUPABASE_URL.includes("TU-PROYECTO") &&
  !SUPABASE_ANON_KEY.includes("TU_SUPABASE");
