import React, { useState } from 'react';
import { Check, Copy, Download, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { QmodProjectConfig, ValidationIssue } from '../types/qmod';
import {
  downloadQmodManifestArchive,
  generateModJson,
  sanitizeModId,
} from '../utils/qmodGenerator';

interface ManifestSectionProps {
  project: QmodProjectConfig;
}

export const ManifestSection: React.FC<ManifestSectionProps> = ({ project }) => {
  const [copied, setCopied] = useState(false);
  const modJson = generateModJson(project);
  const safeId = sanitizeModId(project.modId);

  const checks: ValidationIssue[] = [
    project.modloader === 'Scotland2'
      ? {
          severity: 'ok',
          title: 'Cargador Scotland2 activo',
          detail: 'Recomendado para Meta Quest 3S (Horizon OS Android 12/14 y MBF).',
        }
      : {
          severity: 'warning',
          title: 'QuestLoader seleccionado',
          detail:
            'QuestLoader está obsoleto para la mayoría de juegos actuales en Quest 3S; usa Scotland2 salvo que tu APK use un parche antiguo.',
        },
    project.packageId.includes('.')
      ? {
          severity: 'ok',
          title: `Package ID válido: ${project.packageId}`,
          detail: 'Coincide con el formato reverse-DNS de paquetes Android.',
        }
      : {
          severity: 'error',
          title: 'Package ID incompleto',
          detail: 'Debe tener formato com.Estudio.Juego.',
        },
    project.useLateLoad
      ? {
          severity: 'ok',
          title: 'Carga diferida en lateModFiles',
          detail:
            'Espera a que libil2cpp.so esté inicializado antes de buscar GorillaLocomotion::Player.',
        }
      : {
          severity: 'warning',
          title: 'Carga temprana en modFiles',
          detail:
            'Si enganchas clases de Unity en load(), asegúrate de que il2cpp_functions::Init() ya esté listo.',
        },
  ];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(modJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Manifiesto mod.json y validación Quest 3S
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Revisa el archivo mod.json exacto que leerán QuestPatcher, ModsBeforeFriday y Scotland2 al instalar tu .qmod.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar mod.json'}
          </button>

          <button
            type="button"
            onClick={() => downloadQmodManifestArchive(project, modJson)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar plantilla .qmod
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-slate-900 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950/60 border-b border-slate-800 text-xs text-slate-400 font-mono">
            <span>mod.json</span>
            <span>{safeId} · v{project.version}</span>
          </div>
          <pre className="p-4 text-xs sm:text-sm font-mono leading-relaxed overflow-x-auto">
            <code>{modJson}</code>
          </pre>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            <div className="px-4 py-3 text-sm font-semibold text-slate-900">
              Comprobaciones de compatibilidad
            </div>
            {checks.map((item, index) => (
              <div key={index} className="p-4 flex items-start gap-3">
                {item.severity === 'ok' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                {item.severity === 'warning' && (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                {item.severity === 'error' && (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-medium text-slate-900">{item.title}</div>
                  <div className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                    {item.detail}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 leading-relaxed">
            <div className="font-semibold mb-1">Nota sobre el binario nativo (.so)</div>
            Un archivo .qmod listo para instalar en Meta Quest 3S necesita dentro el binario compilado{' '}
            <span className="font-mono">lib{safeId.replace(/-/g, '_')}.so</span> para arquitectura{' '}
            <span className="font-mono">arm64-v8a</span>. Descarga el proyecto completo (.zip) desde el botón superior para compilarlo en tu equipo con Android NDK y QPM.
          </div>
        </div>
      </div>
    </div>
  );
};
