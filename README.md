# Seguimiento territorial

Aplicacion web mobile-first para registrar visitas comerciales en un mapa compartido.

## Configuracion

1. Crear un proyecto en Supabase.
2. Ejecutar `supabase_setup.sql` desde el SQL Editor.
3. En Supabase Authentication, configurar el proveedor Email.
4. Completar en `js/config.js`:

```js
export const SUPABASE_URL = "https://TU-PROYECTO.supabase.co";
export const SUPABASE_ANON_KEY = "TU_CLAVE_ANON_PUBLIC";
```

Usar siempre la clave **Publishable/Anon**, nunca la clave `service_role` ni `sb_secret`.

## Ejecucion local

Usar HTTPS o `localhost`, porque la geolocalizacion del navegador requiere un contexto seguro.

```powershell
python -m http.server 8080
```

Abrir `http://localhost:8080/login.html`.

## Despliegue

El proyecto puede publicarse en GitHub Pages, Netlify o Vercel. En Supabase Authentication:

- Agregar la URL publica como **Site URL**.
- Agregarla tambien a **Redirect URLs**.
- Activar o desactivar la confirmacion por email segun la politica del equipo.

## Aprobacion de vendedores

Las cuentas nuevas se crean pendientes (`activo = false`) y no pueden consultar visitas hasta que un administrador las habilite.

Despues de ejecutar el SQL, designa el administrador inicial reemplazando el email:

```sql
update public.vendedores
set rol = 'admin', activo = true
where lower(email) = lower('TU_EMAIL');
```

Para aprobar a un vendedor, desde **Supabase → Table Editor → vendedores**, cambia `activo` a `true`. Los perfiles existentes conservan su estado; revisalos antes de habilitar el acceso compartido.
