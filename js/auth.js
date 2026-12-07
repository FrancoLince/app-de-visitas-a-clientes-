import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "./config.js";

export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

export async function signIn(email, password) {
  if (!supabase) throw new Error("Configurá SUPABASE_URL y SUPABASE_ANON_KEY en js/config.js");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  window.location.href = "./login.html";
}

export async function getSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function requireAuth() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const session = await getSession();
  if (!session) {
    window.location.replace("./login.html");
    return null;
  }
  return session;
}

export async function getCurrentProfile() {
  if (!supabase) return null;
  const session = await getSession();
  if (!session) return null;

  const { data, error } = await supabase
    .from("vendedores")
    .select("id,nombre,email,rol,activo")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error) throw error;
  if (data) return data;

  return {
    id: session.user.id,
    nombre: session.user.user_metadata?.full_name || session.user.email?.split("@")[0] || "Vendedor",
    email: session.user.email,
    rol: "vendedor",
    activo: true,
  };
}

async function initializeLogin() {
  const form = document.getElementById("login-form");
  if (!form) return;

  if (isSupabaseConfigured()) {
    const session = await getSession();
    if (session) {
      window.location.replace("./index.html");
      return;
    }
  } else {
    document.getElementById("login-error").textContent =
      "Configurá Supabase en js/config.js antes de iniciar sesión.";
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const button = document.getElementById("login-button");
    const errorElement = document.getElementById("login-error");
    button.disabled = true;
    errorElement.textContent = "";

    try {
      await signIn(
        document.getElementById("email").value.trim(),
        document.getElementById("password").value,
      );
      window.location.replace("./index.html");
    } catch (error) {
      errorElement.textContent =
        error.message === "Invalid login credentials"
          ? "Email o contraseña incorrectos."
          : error.message;
    } finally {
      button.disabled = false;
    }
  });
}

initializeLogin();
