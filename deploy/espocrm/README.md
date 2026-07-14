# Aviso por correo al registrar una incidencia (EspoCRM + Amazon SES)

Cuando el portal crea una `CIncidencia`, EspoCRM envía dos correos:

- **A Sistemas** (`remberto.anez@grupoeldeber.com`): el detalle completo.
- **Al empleado**: confirmación con su número de ticket.

El envío ocurre **en el servidor**. La credencial de SES nunca llega al navegador
(el portal es un bundle estático: todo lo que se compile ahí es público).

---

## 1. Amazon SES

Estado de la cuenta (verificado el 13/07/2026):

- Región **us-east-1** (Norte de Virginia).
- **Acceso a producción concedido** → se puede enviar a cualquier destinatario
  (no hace falta verificar los correos `@grupoeldeber.com` de los empleados).
- Dominio **`eldeber.bo` ya verificado** → el **remitente** debe ser `@eldeber.bo`.
  `grupoeldeber.com` NO está verificado, pero da igual: solo se usa para recibir.

Único paso pendiente en la consola de AWS:

**Configuración de SMTP → Crear credenciales SMTP.** Guarda usuario y contraseña:
**la contraseña se muestra una sola vez** (descarga el CSV).

## 2. EspoCRM → Administración → Outbound Emails

| Campo             | Valor                                   |
|-------------------|-----------------------------------------|
| SMTP Server       | `email-smtp.us-east-1.amazonaws.com`    |
| Port              | `587`                                   |
| Auth              | ✔                                       |
| Security          | `TLS`                                   |
| Username          | usuario SMTP de SES                     |
| Password          | contraseña SMTP de SES                  |
| From Address      | `soporte@eldeber.bo` (dominio verificado en SES) |
| From Name         | `Soporte · Grupo EL DEBER`              |

Usa **Send Test Email** antes de seguir. Si falla ahí, el hook tampoco va a funcionar.

## 3. Instalar el hook

Sube [`SendNotification.php`](SendNotification.php) por WinSCP a:

```
<raíz-de-espocrm>/custom/Espo/Custom/Hooks/CIncidencia/SendNotification.php
```

Crea las carpetas que falten. Luego, permisos y rebuild:

```bash
cd <raíz-de-espocrm>
chown -R www-data:www-data custom/Espo/Custom/Hooks
php rebuild.php
```

(El rebuild también se puede hacer desde Administración → Rebuild.)

## 4. Probar

Registra una incidencia desde el portal. Deben llegar los dos correos.

Si no llegan, el hook loguea el motivo sin romper el registro de la incidencia
(el usuario igual recibe su ticket). Revisa:

```bash
tail -50 <raíz-de-espocrm>/data/logs/espo-*.log
```

## 5. Permiso de LECTURA (para la pantalla "Mis incidencias")

El correo de confirmación lleva un enlace del tipo:

```
http://soporte-incidencias.grupoeldeber.com/?correo=diego.guzman@grupoeldeber.com
```

Al abrirlo, el portal lista las incidencias de ese correo. Para eso, el usuario API
`portal_incidencias` necesita **Read** sobre `CIncidencia` (hoy solo tiene Create y
la consulta devuelve **403**).

**Administración → Roles → `Portal Incidencias`**, fila **Incidencias**:

| Acceso | Crear | Leer | Editar | Borrar |
|---|---|---|---|---|
| activado | sí | **sí** ← cambiar | no | no |

Guardar → **Rebuild**.

### ⚠️ Qué implica dar ese permiso

La API key del portal **viaja en el JavaScript** y cualquiera puede leerla con F12.
Al habilitar `Read`, esa key puede consultar **todas** las incidencias, no solo las
del usuario del enlace. El `?correo=` de la URL **no es una barrera de seguridad**:
cualquiera puede cambiarlo por otro correo.

En la práctica eso significa que un empleado con conocimientos técnicos podría
listar las incidencias de sus compañeros (nombre, correo, problema reportado).
No expone nada del inventario (equipos, préstamos): eso sigue bloqueado.

Si eso no es aceptable, la alternativa es un **enlace con token**: añadir un campo
`token` a `CIncidencia`, que el hook lo genere al crear, y que el enlace sea
`?token=...` en vez de `?correo=...`. Requiere algo más de trabajo en EspoCRM.

## Notas

- El destinatario de Sistemas está en la constante `SOPORTE_EMAIL` del hook.
  Para cambiarlo, edita esa línea y vuelve a hacer rebuild.
- El correo solo se envía **al crear** (`isNew`). Los cambios de estado posteriores
  no disparan avisos.
