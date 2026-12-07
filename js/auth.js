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

export async function signUp(fullName, email, password) {
  if (!supabase) throw new Error("Configurá SUPABASE_URL y SUPABASE_ANON_KEY en js/config.js");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${window.location.origin}${window.location.pathname.replace(/login\.html$/, "index.html")}`,
    },
  });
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
    if (!window.location.pathname.endsWith("/login.html")) {
      window.location.replace("./login.html");
    }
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
  let signupMode = false;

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
    if (signupMode) {
      const fullName = document.getElementById("full-name");
      if (!fullName.value.trim()) {
        document.getElementById("login-error").textContent = "Ingresá tu nombre completo.";
        fullName.focus();
        return;
      }
    }
    if (!form.reportValidity()) return;

    const button = document.getElementById("login-button");
    const errorElement = document.getElementById("login-error");
    button.disabled = true;
    errorElement.textContent = "";

    try {
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;

      if (signupMode) {
        const fullName = document.getElementById("full-name").value.trim();
        const data = await signUp(fullName, email, password);
        if (data.session) {
          window.location.replace("./index.html");
        } else {
          errorElement.className = "login-error success";
          errorElement.textContent =
            "Cuenta creada. Revisá tu email para confirmar la dirección antes de iniciar sesión.";
          setAuthMode(false);
        }
      } else {
        await signIn(email, password);
        window.location.replace("./index.html");
      }
    } catch (error) {
      errorElement.textContent =
        error.message === "Invalid login credentials"
          ? "Email o contraseña incorrectos."
          : error.message === "User already registered"
            ? "Ya existe una cuenta con este email."
            : error.message;
    } finally {
      button.disabled = false;
    }
  });

  const setAuthMode = (createAccount) => {
    signupMode = createAccount;
    document.getElementById("name-field").hidden = !createAccount;
    document.getElementById("full-name").required = createAccount;
    document.getElementById("password").autocomplete = createAccount
      ? "new-password"
      : "current-password";
    document.getElementById("login-button").textContent = createAccount
      ? "Crear cuenta"
      : "Iniciar sesión";
    document.getElementById("auth-mode-button").textContent = createAccount
      ? "Ya tengo una cuenta"
      : "Crear una cuenta nueva";
    document.getElementById("login-help").textContent = createAccount
      ? "Creá tu cuenta para aparecer como vendedor y registrar visitas."
      : "Ingresá con tu cuenta para ver y registrar las visitas del equipo.";
    document.getElementById("login-error").className = "login-error";
    document.getElementById("login-error").textContent = "";
  };

  document.getElementById("auth-mode-button").addEventListener("click", () => {
    setAuthMode(!signupMode);
  });
}

initializeLogin();
