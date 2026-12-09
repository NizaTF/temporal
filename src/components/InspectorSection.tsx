import React, { useRef, useState } from 'react';
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  FileArchive,
} from 'lucide-react';
import { InspectedQmodResult } from '../types/qmod';
import {
  inspectQmodFile,
  rebuildQmodWithEditedManifest,
} from '../utils/qmodInspector';
import { triggerBlobDownload } from '../utils/qmodGenerator';

export const InspectorSection: React.FC = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [result, setResult] = useState<InspectedQmodResult | null>(null);
  const [editedModJson, setEditedModJson] = useState<string>('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (file: File) => {
    setLoading(true);
    setJsonError(null);
    try {
      const inspected = await inspectQmodFile(file);
      setSourceFile(file);
      setResult(inspected);
      setEditedModJson(inspected.rawModJson ?? '');
    } catch {
      setJsonError('No se pudo leer el archivo. Asegúrate de que sea un .qmod o .zip válido.');
    } finally {
      setLoading(false);
    }
  };

  const handleRebuild = async () => {
    if (!sourceFile) return;
    try {
      JSON.parse(editedModJson);
      setJsonError(null);
    } catch {
      setJsonError('El mod.json editado tiene un error de sintaxis JSON.');
      return;
    }

    const blob = await rebuildQmodWithEditedManifest(sourceFile, editedModJson);
    const outName = sourceFile.name.replace(/\.(qmod|zip)$/i, '') + '-editado.qmod';
    triggerBlobDownload(blob, outName);
  };

  const handleAutoFixQuestPatcher = () => {
    try {
      const parsed = JSON.parse(editedModJson) as Record<string, unknown>;
      if (Array.isArray(parsed.dependencies)) {
        parsed.dependencies = parsed.dependencies.filter((raw) => {
          const dep = raw as { id?: string; downloadIfMissing?: string };
          return dep?.id !== 'scotland2';
        });
      }
      setEditedModJson(JSON.stringify(parsed, null, 2));
      setJsonError(null);
    } catch {
      setJsonError('No se pudo parsear mod.json para corregirlo automáticamente.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
          Inspector y validador de paquetes .qmod
        </h2>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Sube cualquier archivo .qmod existente para verificar su manifiesto mod.json, comprobar si sus binarios .so están compilados para ARM64 (Meta Quest 3S) y corregir metadatos.
        </p>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const dropped = e.dataTransfer.files[0];
          if (dropped) void handleFile(dropped);
        }}
        className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-emerald-600/60 transition-colors"
      >
        <input
          ref={inputRef}
          type="file"
          accept=".qmod,.zip"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) void handleFile(picked);
          }}
        />
        <FileArchive className="w-8 h-8 text-slate-400 mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-900">
          Arrastra un archivo .qmod aquí o selecciónalo desde tu equipo
        </p>
        <p className="mt-1 text-xs text-slate-500">
          El análisis se ejecuta localmente en tu navegador, sin subir archivos a servidores externos.
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          {loading ? 'Analizando paquete...' : 'Seleccionar archivo .qmod'}
        </button>
      </div>

      {jsonError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          {jsonError}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-4">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {result.fileName}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {(result.fileSizeBytes / 1024).toFixed(1)} KB · {result.entries.length} entradas ·{' '}
                {result.soFiles.length} librerías nativas (.so)
              </div>
            </div>

            {result.rawModJson !== null && (
              <div className="flex flex-wrap items-center gap-2.5">
                {result.issues.some((i) => i.title.includes('QuestPatcher')) && (
                  <button
                    type="button"
                    onClick={handleAutoFixQuestPatcher}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-amber-900 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 transition-colors cursor-pointer"
                  >
                    Corregir mod.json para QuestPatcher
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRebuild}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Reempaquetar .qmod corregido
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                <div className="px-4 py-3 text-sm font-semibold text-slate-900">
                  Diagnóstico Quest 3S
                </div>
                {result.issues.map((issue, i) => (
                  <div key={i} className="p-4 flex items-start gap-3">
                    {issue.severity === 'ok' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    {issue.severity === 'warning' && (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    {issue.severity === 'error' && (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {issue.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {issue.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">
                  Contenido del archivo
                </div>
                <div className="overflow-x-auto max-h-64">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2 px-4">Ruta</th>
                        <th className="py-2 px-4 text-right">Tamaño</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {result.entries.map((entry) => (
                        <tr key={entry.name}>
                          <td className="py-2 px-4 text-slate-800">{entry.name}</td>
                          <td className="py-2 px-4 text-right text-slate-500 tabular-nums">
                            {entry.dir
                              ? 'dir'
                              : `${(entry.sizeBytes / 1024).toFixed(1)} KB`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-950/70 border-b border-slate-800 text-xs font-mono text-slate-300">
                Editor rápido de mod.json
              </div>
              {result.rawModJson !== null ? (
                <textarea
                  value={editedModJson}
                  onChange={(e) => setEditedModJson(e.target.value)}
                  spellCheck={false}
                  aria-label="Editor de mod.json del paquete subido"
                  className="w-full h-[460px] p-4 bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none resize-y"
                />
              ) : (
                <div className="p-6 text-sm text-slate-400">
                  No se encontró mod.json en este archivo.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
