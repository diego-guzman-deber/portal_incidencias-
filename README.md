# Portal de Incidencias (público)

Página que usan los **empleados** para reportar fallas de hardware.
Solo tiene el formulario de reporte: **no expone el inventario ni el panel administrativo**.

- Guarda las incidencias en **EspoCRM** (entidad `CIncidencia`).
- Al registrar, le muestra al usuario su **número de ticket**.
- El panel para ver/gestionar el estado vive en el otro proyecto (`inventario/`), solo para administradores.

---

## ⚠️ ANTES DE DESPLEGAR: crea la API key restringida

La API key viaja al navegador del usuario (queda visible en el JS). **Nunca uses aquí la key
del usuario `inventario`**, porque con ella se puede leer todo el inventario (equipos,
empleados, préstamos...).

**Crea un usuario API dedicado en EspoCRM:**

1. **Administración → API Users → Create**
   - Nombre: `portal_incidencias`
   - Tipo: API · Autenticación: **API Key**
2. **Administración → Roles → Create** (ej. `Portal Incidencias`)
   - `Incidencia (CIncidencia)`: **Access: enabled**, **Create: yes**
   - Read / Edit / Delete: **no** (el portal solo crea)
   - **Todo lo demás** (`CEquipo`, `CRegistroEmpleados`, `CPrestamo`, `CAsignacion`,
     `CProveedor`...): **Access: disabled**
3. Asigna ese Role al usuario `portal_incidencias`.
4. **Administración → Rebuild.**
5. Copia su API Key y pégala en el `.env`:

```env
VITE_INCIDENTS_API_URL=http://local.grupoeldeber.com/api/v1
VITE_INCIDENTS_API_KEY=<la key de portal_incidencias>
```

Así, aunque un usuario extraiga la key del JS, **solo podrá crear incidencias**.

---

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:4000
```

## Producción (Nginx, red interna)

Dominio del portal: **`soporte-incidencias.grupoeldeber.com`**

El portal es solo para empleados dentro de la oficina: **no se publica a internet**.
Vive en el mismo servidor (`sisubu02`) y del mismo modo que `inventario.grupoeldeber.com`.

### 1. DNS interno

Pedir al área de redes un registro **A** en la zona interna `grupoeldeber.com`:

```
soporte-incidencias.grupoeldeber.com  →  <misma IP que inventario.grupoeldeber.com>
```

Es la misma IP del servidor; Nginx separa los sitios por `server_name`.

### 2. Compilar

```bash
npm run build    # genera dist/
```

`.env.production` fija `VITE_INCIDENTS_API_URL=/api/v1` (relativo). La key sale de `.env`.

> La key y la URL se incrustan en el bundle **al compilar**: si cambias los `.env`,
> hay que volver a correr `npm run build`.

### 3. Subir SOLO el build

```
/var/www/htmlnodejs/portal_incidencias/dist/
```

A diferencia de `inventario/`, aquí **no se sube el código fuente ni `node_modules`**:
el servidor solo necesita los archivos estáticos de `dist/`.

### 4. Nginx

Usa [`deploy/incidencias.nginx.conf`](deploy/incidencias.nginx.conf):

```bash
sudo cp deploy/incidencias.nginx.conf /etc/nginx/sites-available/soporte-incidencias.grupoeldeber.com
sudo ln -s /etc/nginx/sites-available/soporte-incidencias.grupoeldeber.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

> Si tu Nginx no usa `sites-available/sites-enabled` (compruébalo con
> `grep include /etc/nginx/nginx.conf`), deja el archivo como
> `/etc/nginx/conf.d/soporte-incidencias.conf` y omite el `ln -s`.

Ese vhost sirve `dist/` y hace **reverse-proxy solo de `/api/v1/CIncidencia`** hacia
EspoCRM. Dos motivos:

- **Sin CORS**: la página y la API quedan en el mismo origen, así que el navegador no
  hace preflight y no hay que tocar nada en EspoCRM.
- **Superficie mínima**: es un `location =` exacto, así que desde la URL pública no se
  alcanza ningún otro endpoint de la API.

## Verificar que el bundle es seguro

Tras compilar, confirma que no se filtró nada del inventario:

```bash
grep -c "CEquipo\|CRegistroEmpleados\|CPrestamo" dist/assets/*.js   # debe dar 0
```
