// =============================================================================
// Servicio del portal público. SOLO crea incidencias en EspoCRM (CIncidencia).
//
// A propósito NO existe aquí ninguna función para leer/editar incidencias ni
// para tocar el inventario: este código llega al navegador de cualquier usuario.
// =============================================================================

export const INCIDENTS_API_URL =
  import.meta.env.VITE_INCIDENTS_API_URL ?? 'http://local.grupoeldeber.com/api/v1';

/**
 * Key del usuario API "portal_incidencias" (rol create-only sobre CIncidencia).
 * OJO: esta key es visible en el JS. NUNCA pongas aquí la key de administrador.
 */
const API_KEY = import.meta.env.VITE_INCIDENTS_API_KEY ?? '';

const ENTITY = 'CIncidencia';

// Dominio corporativo obligatorio para el correo del usuario.
export const CORPORATE_DOMAIN = '@grupoeldeber.com';

// Áreas disponibles.
export const AREAS = [
  'Redacción',
  'Edición',
  'Periodismo',
  'Comercial',
  'Marketing',
  'Administración',
  'Recursos Humanos',
  'Contabilidad',
  'Sistemas / TI',
  'Producción',
  'Distribución',
  'Gerencia',
] as const;

// Artículos sugeridos (el campo es de texto libre: se pueden escribir otros).
export const ARTICULOS = [
  'Computadora de escritorio',
  'Laptop',
  'Monitor',
  'Teclado',
  'Mouse',
  'Impresora',
  'Escáner',
  'Teléfono IP',
  'Proyector',
  'Router / Red',
  'UPS',
  'Otro',
] as const;

export interface CreateIncidentPayload {
  usuario: string;
  correo: string;
  area: string;
  articulo: string;
  problema: string;
}

function paraCorreo(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function construirCorreo(nombre: string, apellido: string): string {
  const n = paraCorreo(nombre);
  const a = paraCorreo(apellido);
  if (!n || !a) return '';
  return `${n}.${a}${CORPORATE_DOMAIN}`;
}

/** Respuesta relevante tras crear (para mostrarle el ticket al usuario). */
export interface CreatedIncident {
  id: string;
  ticketId: string;
}

/** Crea una incidencia. Devuelve el ticket generado por EspoCRM. */
export async function createIncident(
  payload: CreateIncidentPayload,
): Promise<CreatedIncident> {
  if (!API_KEY) {
    throw new Error(
      'Falta configurar VITE_INCIDENTS_API_KEY en el .env del portal.',
    );
  }

  const res = await fetch(`${INCIDENTS_API_URL}/${ENTITY}`, {
    method: 'POST',
    headers: {
      'X-Api-Key': API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // "name" es el campo principal de EspoCRM (obligatorio).
      name: `${payload.usuario} · ${payload.articulo}`,
      usuario: payload.usuario,
      correo: payload.correo,
      area: payload.area,
      articulo: payload.articulo,
      problema: payload.problema,
      estado: 'Pendiente',
    }),
  });

  if (!res.ok) {
    const reason = res.headers.get('X-Status-Reason') ?? '';
    if (res.status === 403) {
      throw new Error(
        'El portal no tiene permiso para registrar incidencias. Avisa a Sistemas.',
      );
    }
    throw new Error(reason || 'No se pudo registrar la incidencia.');
  }

  const data = await res.json();
  return { id: data.id, ticketId: data.ticketId ?? '' };
}

/** Traduce cualquier error a un mensaje legible. */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof TypeError) {
    return 'No se pudo conectar con el servidor. Intenta de nuevo en unos minutos.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

// =============================================================================
// Consulta: "mis incidencias"
// =============================================================================

export const ESTADOS = ['Pendiente', 'En proceso', 'Solucionado'] as const;
export type Estado = (typeof ESTADOS)[number];

/** Colores del chip por estado. */
export const ESTADO_CHIP: Record<string, string> = {
  Pendiente: 'text-amber-700 border-amber-300 bg-amber-50',
  'En proceso': 'text-blue-700 border-blue-300 bg-blue-50',
  Solucionado: 'text-green-700 border-green-300 bg-green-50',
};

/** Incidencia tal como la muestra el portal al usuario. */
export interface MyIncident {
  id: string;
  ticketId: string;
  area: string;
  articulo: string;
  problema: string;
  estado: Estado;
  solucion?: string;
  tecnico?: string;
  fechaResolucion?: string | null;
  createdAt: string;
}

/** Convierte datetime de EspoCRM ("YYYY-MM-DD HH:mm:ss" UTC) a ISO. */
function espoToIso(s?: string | null): string | null {
  if (!s) return null;
  return s.includes('T') ? s : `${s.replace(' ', 'T')}Z`;
}

/** Fecha y hora como día/mes/año (13/07/2026 15:42). */
export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${mi}`;
}

/**
 * Devuelve las incidencias registradas con ese correo, de la más nueva a la
 * más vieja. Requiere que el usuario API del portal tenga permiso de LECTURA
 * sobre CIncidencia en EspoCRM.
 */
export async function getIncidentsByEmail(
  correo: string,
): Promise<MyIncident[]> {
  if (!API_KEY) {
    throw new Error('Falta configurar VITE_INCIDENTS_API_KEY en el .env del portal.');
  }

  const params = new URLSearchParams({
    maxSize: '50',
    offset: '0',
    orderBy: 'createdAt',
    order: 'desc',
    // Filtro de EspoCRM: correo == el del usuario.
    'where[0][type]': 'equals',
    'where[0][attribute]': 'correo',
    'where[0][value]': correo,
  });

  const res = await fetch(`${INCIDENTS_API_URL}/${ENTITY}?${params.toString()}`, {
    headers: { 'X-Api-Key': API_KEY },
  });

  if (!res.ok) {
    if (res.status === 403) {
      throw new Error(
        'El portal no tiene permiso para consultar incidencias. Avisa a Sistemas.',
      );
    }
    const reason = res.headers.get('X-Status-Reason') ?? '';
    throw new Error(reason || 'No se pudieron cargar tus incidencias.');
  }

  const data = await res.json();
  return (data.list ?? []).map(
    (r: any): MyIncident => ({
      id: r.id,
      ticketId: r.ticketId ?? '',
      area: r.area ?? '',
      articulo: r.articulo ?? '',
      problema: r.problema ?? '',
      estado: (r.estado ?? 'Pendiente') as Estado,
      solucion: r.solucion ?? undefined,
      tecnico: r.tecnico ?? undefined,
      fechaResolucion: espoToIso(r.fechaResolucion),
      createdAt: espoToIso(r.createdAt) ?? '',
    }),
  );
}
