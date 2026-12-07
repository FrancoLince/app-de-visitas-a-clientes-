Actúa como un desarrollador Full-Stack Senior. Necesito construir una aplicación web Mobile-First para el seguimiento territorial de ventas en la calle (prospección de comercios), pensada para que un equipo de vendedores registre en un mapa compartido qué locales y zonas ya fueron visitados, evitando ofrecer nuestros servicios dos veces al mismo lugar.

### Stack Tecnológico y Reglas Estrictas
- **Frontend:** HTML5, CSS3 y JavaScript Vanilla (ES6+ con módulos). **Importante:** Mantén estricta separación de responsabilidades; nada de CSS ni JS inline dentro del HTML.
- **Mapas y Geolocalización:** Leaflet.js con OpenStreetMap y uso de la API `navigator.geolocation` (con manejo claro de errores si no hay HTTPS o permisos).
- **Backend / Base de Datos / Auth:** Supabase (cliente JS v2 vía CDN).
- **Centro inicial por defecto del mapa:** San Juan, Argentina (`lat: -31.5375, lng: -68.5364`, zoom `14`), mientras se obtiene la ubicación GPS real del dispositivo.

### Estructura de Archivos a Generar
Crea exactamente esta estructura de proyecto:
```text
lk-prospeccion-mapa/
├── index.html              # Mapa a pantalla completa, barra superior de filtros, botón flotante "Marcar acá" y modal de carga/detalle
├── login.html              # Pantalla simple de inicio de sesión con Supabase Auth
├── supabase_setup.sql      # Script SQL para crear tablas, relaciones y políticas RLS en Supabase
├── css/
│   ├── styles.css          # Variables CSS, diseño mobile-first, modales, formularios y botones táctiles
│   └── map.css             # Estilos del contenedor del mapa, pines personalizados por estado y popups
└── js/
    ├── config.js           # Constantes de configuración (SUPABASE_URL, SUPABASE_ANON_KEY, COORDS_DEFAULT)
    ├── auth.js             # Protección de rutas, login, logout y obtención del perfil del vendedor activo
    ├── db.js               # Funciones CRUD con Supabase (obtener visitas, crear visita, actualizar estado/notas)
    ├── map.js              # Inicialización de Leaflet, seguimiento de ubicación GPS del usuario, renderizado de pines y captura de clic en mapa
    └── ui.js               # Control de modales, formularios, filtros por estado/vendedor y notificaciones toast