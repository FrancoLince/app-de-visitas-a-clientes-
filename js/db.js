import { supabase, getSession } from "./auth.js";

export async function fetchVisits() {
  if (!supabase) throw new Error("Supabase no está configurado");
  const { data, error } = await supabase
    .from("visitas")
    .select("*, vendedor:vendedores(id,nombre,email)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchSellers() {
  if (!supabase) throw new Error("Supabase no está configurado");
  const { data, error } = await supabase
    .from("vendedores")
    .select("id,nombre,email")
    .eq("activo", true)
    .order("nombre");
  if (error) throw error;
  return data || [];
}

export async function createVisit(payload) {
  if (!supabase) throw new Error("Supabase no está configurado");
  const session = await getSession();
  if (!session) throw new Error("Tu sesión expiró");
  const { data, error } = await supabase
    .from("visitas")
    .insert({
      ...payload,
      vendedor_id: session.user.id,
    })
    .select("*, vendedor:vendedores(id,nombre,email)")
    .single();
  if (error) throw error;
  return data;
}

export async function updateVisit(id, payload) {
  if (!supabase) throw new Error("Supabase no está configurado");
  const { data, error } = await supabase
    .from("visitas")
    .update(payload)
    .eq("id", id)
    .select("*, vendedor:vendedores(id,nombre,email)")
    .single();
  if (error) throw error;
  return data;
}

export async function deleteVisit(id) {
  if (!supabase) throw new Error("Supabase no está configurado");
  const { error } = await supabase.from("visitas").delete().eq("id", id);
  if (error) throw error;
}

export function subscribeToVisits(callback) {
  if (!supabase) return null;
  return supabase
    .channel("visitas-en-tiempo-real")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "visitas" },
      callback,
    )
    .subscribe();
}
