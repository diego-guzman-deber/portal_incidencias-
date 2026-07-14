import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  ESTADO_CHIP,
  formatDateTime,
  getErrorMessage,
  getIncidentsByEmail,
  type MyIncident,
} from '../services/incidentsService';

interface MyIncidentsProps {
  /** Correo del usuario. Llega en el enlace del email: ?correo=... */
  correo: string;
  /** Volver al formulario para reportar una nueva incidencia. */
  onReportar: () => void;
}

/** Pantalla "Mis incidencias": el usuario ve el estado de todo lo que reportó. */
export default function MyIncidents({ correo, onReportar }: MyIncidentsProps) {
  const [incidencias, setIncidencias] = useState<MyIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIncidencias(await getIncidentsByEmail(correo));
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudieron cargar tus incidencias.'));
    } finally {
      setLoading(false);
    }
  }, [correo]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cuenta = (estado: string) =>
    incidencias.filter((i) => i.estado === estado).length;

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Mis incidencias</h2>
            <p className="mt-1 text-sm text-slate-500">
              Reportadas con{' '}
              <span className="font-medium text-slate-700">{correo}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={cargar}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              Actualizar
            </button>
            <button
              onClick={onReportar}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <Plus size={16} />
              Reportar otra
            </button>
          </div>
        </div>

        {/* Resumen por estado */}
        {!loading && !error && incidencias.length > 0 && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Total', value: incidencias.length, color: 'text-slate-900' },
              { label: 'Pendiente', value: cuenta('Pendiente'), color: 'text-amber-600' },
              { label: 'En proceso', value: cuenta('En proceso'), color: 'text-blue-600' },
              { label: 'Solucionado', value: cuenta('Solucionado'), color: 'text-green-600' },
            ].map((c) => (
              <div key={c.label} className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs text-slate-500">{c.label}</p>
                <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-16">
          <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-blue-600" />
        </div>
      )}

      {!loading && !error && incidencias.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <FileText size={40} className="mx-auto mb-3 text-slate-300" />
          <p className="font-medium text-slate-600">
            No tienes incidencias registradas
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Cuando reportes un problema, aparecerá aquí con su estado.
          </p>
        </div>
      )}

      {/* Listado */}
      {!loading &&
        !error &&
        incidencias.map((inc) => (
          <div
            key={inc.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-slate-100 p-2 text-slate-500">
                  <Wrench size={18} />
                </div>
                <div>
                  <p className="font-bold text-slate-800">{inc.ticketId}</p>
                  <p className="text-xs text-slate-400">
                    <Clock size={12} className="mr-1 inline" />
                    {formatDateTime(inc.createdAt)}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  ESTADO_CHIP[inc.estado] ??
                  'text-slate-600 border-slate-300 bg-slate-50'
                }`}
              >
                {inc.estado}
              </span>
            </div>

            <div className="mt-4 space-y-1 text-sm">
              <p>
                <span className="text-slate-500">Artículo:</span>{' '}
                <span className="font-medium text-slate-800">{inc.articulo}</span>
              </p>
              <p className="text-slate-600">
                <span className="text-slate-500">Problema:</span> {inc.problema}
              </p>
            </div>

            {/* Solución, si Sistemas ya la resolvió */}
            {inc.solucion && (
              <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-green-700">
                  <CheckCircle2 size={14} />
                  Solución de Sistemas
                  {inc.tecnico && (
                    <span className="font-normal text-green-600">· {inc.tecnico}</span>
                  )}
                </p>
                <p className="mt-1 text-sm text-green-900">{inc.solucion}</p>
                {inc.fechaResolucion && (
                  <p className="mt-1 text-xs text-green-600">
                    Resuelta el {formatDateTime(inc.fechaResolucion)}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
    </div>
  );
}
