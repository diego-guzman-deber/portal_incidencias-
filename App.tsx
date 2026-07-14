import React, { useState } from 'react';
import { Wrench } from 'lucide-react';
import IncidentForm from './components/IncidentForm';
import MyIncidents from './components/MyIncidents';

/** Lee el correo del enlace: /?correo=diego.guzman@grupoeldeber.com */
function correoDeLaUrl(): string {
  try {
    const value = new URLSearchParams(window.location.search).get('correo');
    return value ? value.trim().toLowerCase() : '';
  } catch {
    return '';
  }
}

/**
 * Portal de incidencias.
 *
 * Dos pantallas, sin router (basta con el parámetro de la URL):
 *   /                        → formulario para reportar
 *   /?correo=<tu-correo>     → "Mis incidencias" (el enlace que va en el correo)
 *
 * No hay navegación al inventario ni al panel administrativo: los usuarios no
 * deben enterarse de que existen.
 */
export default function App() {
  const [correo, setCorreo] = useState<string>(correoDeLaUrl);

  /** Vuelve al formulario y limpia el ?correo= de la barra de direcciones. */
  const irAReportar = () => {
    window.history.pushState({}, '', window.location.pathname);
    setCorreo('');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Encabezado */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4 sm:px-6">
          <div className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-extrabold tracking-tight text-white">
            EL DEBER
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800">Soporte Técnico</h1>
            <p className="text-xs text-slate-500">
              Reporte de incidencias de hardware
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        {correo ? (
          // Llegó desde el enlace del correo: ve el estado de sus incidencias.
          <MyIncidents correo={correo} onReportar={irAReportar} />
        ) : (
          <>
            <div className="flex items-start gap-4 rounded-xl border border-blue-100 bg-white p-6 shadow-sm">
              <div className="mt-0.5 shrink-0 text-blue-600">
                <Wrench size={36} />
              </div>
              <div>
                <h2 className="mb-1 text-xl font-bold text-slate-800">
                  ¿Tienes un problema con tu equipo?
                </h2>
                <p className="text-sm leading-relaxed text-slate-500">
                  Si tu computadora, monitor, impresora o cualquier equipo presenta
                  una falla, regístrala aquí. El departamento de TI revisará tu
                  incidencia y le dará seguimiento. Al terminar recibirás un{' '}
                  <strong className="text-slate-700">número de ticket</strong> por
                  correo, con un enlace para seguir su estado.
                </p>
              </div>
            </div>

            <IncidentForm />
          </>
        )}
      </main>

      <footer className="pb-8 text-center text-xs text-slate-400">
        Grupo EL DEBER · Departamento de Sistemas
      </footer>
    </div>
  );
}
