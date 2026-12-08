# Cosmos Explorer — Microservicio + Base de Datos (Local XAMPP y Nube con Neon)

## Arquitectura

```text
[Frontend React (Vite)] ──HTTP/JSON──▶ [Microservicio Node.js / Express] ──▶ [Base de Datos Real]
  (Cloudflare Pages)                       (Render / Cloud)                    (Neon PostgreSQL en Nube
                                                                                o XAMPP MySQL en Local)
```

El microservicio vive en `microservice/` y soporta automáticamente **XAMPP MySQL** en local y **Neon PostgreSQL** (o MySQL en la nube) en producción mediante `DATABASE_URL`.

---

## Parte 1: Probar en Local con XAMPP MySQL

1. Abre **XAMPP Control Panel** e inicia **MySQL**.
2. *(Opcional)* El microservicio crea automáticamente `cosmos_explorer` y la tabla `sightings`. También puedes importar `microservice/sql/schema.sql` en `http://localhost/phpmyadmin`.
3. Inicia el microservicio y el frontend:
   ```powershell
   cd C:\Users\Angel\.gemini\antigravity\scratch\cosmos-explorer\microservice
   npm run dev
   ```
   ```powershell
   cd C:\Users\Angel\.gemini\antigravity\scratch\cosmos-explorer
   npm run dev
   ```

---

## Parte 2: Desplegar en la Nube (100% Gratis, sin tarjeta)

### Paso A: Base de Datos en la Nube con Neon (`neon.tech`)
1. Entra a **https://neon.tech** → **Sign Up** → **Continue with GitHub** (no pide tarjeta).
2. Crea un proyecto (ej. `cosmos-explorer`).
3. En el Dashboard de Neon, haz clic en **Connect** y copia el **Connection string** (`postgresql://...`).
   *(El microservicio crea automáticamente la tabla `sightings` y los 4 registros iniciales al conectarse, o puedes pegar `microservice/sql/schema.postgres.sql` en el SQL Editor de Neon).*

### Paso B: Desplegar el Microservicio en Render (`render.com`)
1. Sube tus cambios a GitHub (`git add .`, `git commit`, `git push origin main`).
2. Entra a **https://render.com** → **New +** → **Web Service** → selecciona tu repositorio.
3. Configura:
   - **Root Directory:** `microservice`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. Agrega las **Environment Variables**:
   - `DATABASE_URL` = *(tu connection string `postgresql://...` de Neon)*
   - `DB_SSL` = `true`
   - `CORS_ORIGIN` = `*`
5. Verifica `https://TU-SERVICIO.onrender.com/health` → debe responder `"database": "connected", "engine": "postgres"`.

### Paso C: Desplegar el Frontend React en Cloudflare Pages
1. Entra a **https://dash.cloudflare.com** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Configura:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Agrega la variable de entorno:
   - `VITE_API_URL` = `https://TU-SERVICIO.onrender.com` *(sin `/` al final)*
4. Pulsa **Save and Deploy**.
