import React, { useState } from 'react';
import { Check, Copy, Download, RotateCcw, FileCode2 } from 'lucide-react';
import { GeneratedFile } from '../types/qmod';
import { triggerBlobDownload } from '../utils/qmodGenerator';

interface CodeEditorSectionProps {
  files: GeneratedFile[];
  overrides: Record<string, string>;
  onUpdateOverride: (path: string, content: string | null) => void;
}

export const CodeEditorSection: React.FC<CodeEditorSectionProps> = ({
  files,
  overrides,
  onUpdateOverride,
}) => {
  const [selectedPath, setSelectedPath] = useState<string>('src/main.cpp');
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const isModified = activeFile ? overrides[activeFile.path] !== undefined : false;
  const activeContent = activeFile
    ? overrides[activeFile.path] ?? activeFile.content
    : '';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadSingle = () => {
    if (!activeFile) return;
    const blob = new Blob([activeContent], { type: 'text/plain;charset=utf-8' });
    const baseName = activeFile.path.split('/').pop() ?? 'archivo.txt';
    triggerBlobDownload(blob, baseName);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
          Editor del proyecto C++20 y archivos de compilación
        </h2>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Inspecciona o edita directamente cualquier archivo del proyecto. Tus cambios manuales se conservarán al exportar el archivo .zip.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
          <div className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider bg-slate-50">
            Estructura del proyecto
          </div>
          {files.map((file) => {
            const active = file.path === activeFile?.path;
            const modified = overrides[file.path] !== undefined;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                  active ? 'bg-emerald-50/70 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <FileCode2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    active ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-medium truncate">
                      {file.path}
                    </span>
                    {modified && (
                      <span className="text-[11px] font-medium text-amber-700 shrink-0">
                        Editado
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                    {file.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-950/70 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              <span>{activeFile?.path}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400 tabular-nums">
                {activeContent.split('\n').length} líneas
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isModified && activeFile && (
                <button
                  type="button"
                  onClick={() => onUpdateOverride(activeFile.path, null)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-amber-200 bg-amber-950/70 border border-amber-700/60 rounded hover:bg-amber-900/60 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar generado
                </button>
              )}

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>

              <button
                type="button"
                onClick={handleDownloadSingle}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar
              </button>
            </div>
          </div>

          <textarea
            value={activeContent}
            onChange={(e) => activeFile && onUpdateOverride(activeFile.path, e.target.value)}
            spellCheck={false}
            aria-label={`Editor de código para ${activeFile?.path}`}
            className="w-full h-[560px] p-4 bg-slate-900 text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none resize-y"
          />
        </div>
      </div>
    </div>
  );
};
