import React, { useMemo, useState } from 'react';
import { Send, CheckCircle2, AlertCircle, RotateCcw, Mail } from 'lucide-react';
import {
  AREAS,
  CORPORATE_DOMAIN,
  construirCorreo,
  createIncident,
  getErrorMessage,
} from '../services/incidentsService';

interface FormState {
  nombre: string;
  apellido: string;
  area: string;
  articulo: string;
  problema: string;
}

const EMPTY: FormState = {
  nombre: '',
  apellido: '',
  area: '',
  articulo: '',
  problema: '',
};

type Errors = Partial<Record<keyof FormState, string>>;

const inputBase =
  'w-full px-3 py-2 rounded-lg border bg-white text-sm text-slate-900 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500';

export default function IncidentForm() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const correo = useMemo(
    () => construirCorreo(form.nombre, form.apellido),
    [form.nombre, form.apellido],
  );

  const handleChange =
    (field: keyof FormState) =>
    (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

  const validate = (): boolean => {
    const next: Errors = {};

    const nombre = form.nombre.trim();
    if (nombre.length < 2) next.nombre = 'Ingresa tu nombre.';
    else if (!/^[A-Za-zÀ-ÿñÑ'\- ]+$/.test(nombre))
      next.nombre = 'El nombre solo puede tener letras.';

    const apellido = form.apellido.trim();
    if (apellido.length < 2) next.apellido = 'Ingresa tu primer apellido.';
    else if (!/^[A-Za-zÀ-ÿñÑ'\- ]+$/.test(apellido))
      next.apellido = 'El apellido solo puede tener letras.';

    if (!form.area) next.area = 'Selecciona tu área.';
    if (!form.articulo.trim()) next.articulo = 'Indica el artículo afectado.';
    if (form.problema.trim().length < 5)
      next.problema = 'Describe el problema con más detalle.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const created = await createIncident({
        usuario: `${form.nombre.trim()} ${form.apellido.trim()}`,
        correo: correo.trim().toLowerCase(),
        area: form.area,
        articulo: form.articulo.trim(),
        problema: form.problema.trim(),
      });
      setTicket(created.ticketId || '(sin número)');
      setForm(EMPTY);
      setErrors({});
    } catch (err) {
      setApiError(getErrorMessage(err, 'No se pudo registrar la incidencia.'));
    } finally {
      setSubmitting(false);
    }
  };

  const errorClass = (field: keyof FormState) =>
    errors[field] ? 'border-red-400' : 'border-slate-300';

  // --- Pantalla de éxito: le mostramos su número de ticket ---
  if (ticket) {
    return (
      <div className="rounded-xl border border-green-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50 text-green-600">
          <CheckCircle2 size={36} />
        </div>
        <h2 className="mb-2 text-xl font-bold text-slate-800">
          ¡Incidencia registrada!
        </h2>
        <p className="mb-5 text-sm text-slate-500">
          El departamento de TI ya la recibió y le dará seguimiento.
        </p>

        <div className="mx-auto mb-6 inline-block rounded-lg border border-slate-200 bg-slate-50 px-6 py-3">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Tu número de ticket
          </p>
          <p className="text-2xl font-bold text-blue-600">{ticket}</p>
        </div>

        <p className="mb-6 text-xs text-slate-400">
          Guarda este número: te servirá para dar seguimiento con Sistemas.
        </p>

        <button
          onClick={() => setTicket(null)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <RotateCcw size={16} />
          Reportar otra incidencia
        </button>
      </div>
    );
  }

  // --- Formulario ---
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="mb-1 text-lg font-semibold text-slate-800">
        Registrar incidencia
      </h2>
      <p className="mb-5 text-sm text-slate-500">
        Completa el formulario con la mayor cantidad de detalles posible.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Nombre */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Nombre <span className="text-red-500">*</span>
            </label>
            <input
              className={`${inputBase} ${errorClass('nombre')}`}
              value={form.nombre}
              onChange={handleChange('nombre')}
              placeholder="Juan"
              autoComplete="given-name"
            />
            {errors.nombre && (
              <p className="mt-1 text-xs text-red-500">{errors.nombre}</p>
            )}
          </div>

          {/* Primer apellido */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Primer apellido <span className="text-red-500">*</span>
            </label>
            <input
              className={`${inputBase} ${errorClass('apellido')}`}
              value={form.apellido}
              onChange={handleChange('apellido')}
              placeholder="Perez"
              autoComplete="family-name"
            />
            {errors.apellido && (
              <p className="mt-1 text-xs text-red-500">{errors.apellido}</p>
            )}
          </div>

          {/* Correo generado automáticamente */}
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Tu correo institucional
            </label>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <Mail size={16} className="shrink-0 text-slate-400" />
              <input
                className="w-full bg-transparent text-sm font-medium text-slate-700 outline-none"
                value={correo}
                readOnly
                placeholder={`nombre.apellido${CORPORATE_DOMAIN}`}
                aria-label="Correo institucional generado"
              />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Se genera automáticamente con tu nombre y primer apellido, usando el dominio {CORPORATE_DOMAIN}.
            </p>
          </div>

          {/* Área */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Área <span className="text-red-500">*</span>
            </label>
            <select
              className={`${inputBase} ${errorClass('area')}`}
              value={form.area}
              onChange={handleChange('area')}
            >
              <option value="">Selecciona tu área…</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            {errors.area && (
              <p className="mt-1 text-xs text-red-500">{errors.area}</p>
            )}
          </div>

          {/* Artículo (texto libre) */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Artículo con falla <span className="text-red-500">*</span>
            </label>
            <input
              className={`${inputBase} ${errorClass('articulo')}`}
              value={form.articulo}
              onChange={handleChange('articulo')}
              placeholder="Ej: laptop, monitor, impresora…"
              autoComplete="off"
            />
            {errors.articulo && (
              <p className="mt-1 text-xs text-red-500">{errors.articulo}</p>
            )}
          </div>

          {/* Problema */}
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              ¿Qué problema tiene? <span className="text-red-500">*</span>
            </label>
            <textarea
              className={`${inputBase} ${errorClass('problema')} resize-y`}
              rows={4}
              value={form.problema}
              onChange={handleChange('problema')}
              placeholder="Ej: la laptop no enciende, el monitor parpadea, no funciona el clic izquierdo…"
            />
            {errors.problema && (
              <p className="mt-1 text-xs text-red-500">{errors.problema}</p>
            )}
          </div>
        </div>

        {apiError && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <Send size={16} />
            )}
            {submitting ? 'Registrando…' : 'Registrar incidencia'}
          </button>
        </div>
      </form>
    </div>
  );
}
