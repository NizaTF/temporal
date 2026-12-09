import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Plus,
  RefreshCw,
  Search,
  Upload,
  Wand2,
} from 'lucide-react';
import { QmodProjectConfig } from '../types/qmod';
import {
  downloadExtractorZip,
  generateExtractScript,
} from '../utils/qmodGenerator';
import {
  analyzeDumpCsFile,
  analyzeGlobalMetadataBuffer,
  DiscoveredClassMatch,
  MetadataAnalysisResult,
} from '../utils/dumpCsParser';

interface AnalyzerSectionProps {
  project: QmodProjectConfig;
  onChange: (updater: (prev: QmodProjectConfig) => QmodProjectConfig) => void;
}

type CategoryFilter = 'all' | 'color' | 'cosmetics' | 'player' | 'network';

export const AnalyzerSection: React.FC<AnalyzerSectionProps> = ({
  project,
  onChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);

  const [analysis, setAnalysis] = useState<MetadataAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncingBridge, setSyncingBridge] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  const scriptContent = useMemo(() => generateExtractScript(project), [project]);

  const autoApplyBestBindings = (result: MetadataAnalysisResult) => {
    if (result.sourceType !== 'dump.cs' || result.classes.length === 0) return;

    const playerCandidate =
      result.classes.find(
        (c) =>
          c.methods.includes('Update') &&
          (c.className.toLowerCase().includes('player') ||
            c.className.toLowerCase().includes('locomotion') ||
            c.className.toLowerCase().includes('rig'))
      ) ?? result.classes.find((c) => c.category === 'player');

    const colorCandidate = result.classes.find((c) => c.category === 'color');
    const colorMethod = colorCandidate?.methods.find((m) =>
      /color|material|fur/i.test(m)
    );

    const cosCandidate = result.classes.find((c) => c.category === 'cosmetics');
    const cosMethod = cosCandidate?.methods.find((m) =>
      /cosmetic|equip|apply|toggle|wardrobe/i.test(m)
    );

    const applied: string[] = [];
    onChange((prev) => ({
      ...prev,
      il2cpp: {
        ...prev.il2cpp,
        ...(playerCandidate
          ? {
              playerNamespace: playerCandidate.namespaceName,
              playerClass: playerCandidate.className,
            }
          : {}),
        ...(colorCandidate
          ? {
              colorClass: colorCandidate.className,
              colorMethod: colorMethod || prev.il2cpp.colorMethod,
            }
          : {}),
        ...(cosCandidate
          ? {
              cosmeticsClass: cosCandidate.className,
              cosmeticsMethod: cosMethod || prev.il2cpp.cosmeticsMethod,
            }
          : {}),
      },
    }));

    if (playerCandidate) applied.push(`Player=${playerCandidate.className}`);
    if (colorCandidate) applied.push(`Color=${colorCandidate.className}`);
    if (cosCandidate) applied.push(`Accesorios=${cosCandidate.className}`);

    if (applied.length > 0) {
      setFeedbackMsg(`Auto-vinculado automáticamente: ${applied.join(' · ')}`);
    } else {
      setFeedbackMsg('Volcado analizado. Selecciona manualmente las clases abajo.');
    }
  };

  const handleSyncFromQuestBridge = async () => {
    setSyncingBridge(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('http://127.0.0.1:47821/dump', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`El puente local respondió con estado ${res.status}.`);
      }
      const text = await res.text();
      if (!text || text.length < 100) {
        throw new Error('El volcado recibido desde Quest 3S está vacío.');
      }
      const parsed = analyzeDumpCsFile('runtime_dump.cs', text.length, text);
      setAnalysis(parsed);
      autoApplyBestBindings(parsed);
    } catch {
      setErrorMsg(
        `No se detectó el puente automático en 127.0.0.1:47821. Ejecuta primero extract-il2cpp.bat en tu PC con el Quest 3S conectado para extraer las clases de ${project.packageId}.`
      );
    } finally {
      setSyncingBridge(false);
    }
  };

  const handleCopyScript = async () => {
    await navigator.clipboard.writeText(scriptContent);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 1800);
  };

  const handleAnalyzeFile = async (file: File) => {
    setLoading(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.cs') || lower.endsWith('.txt')) {
        const text = await file.text();
        setAnalysis(analyzeDumpCsFile(file.name, file.size, text));
      } else if (lower.endsWith('.dat')) {
        const buffer = await file.arrayBuffer();
        setAnalysis(analyzeGlobalMetadataBuffer(file.name, buffer));
      } else if (lower.endsWith('.apk') || lower.endsWith('.zip')) {
        const buffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(buffer);
        const metaEntry = Object.values(zip.files).find(
          (entry) =>
            !entry.dir && entry.name.toLowerCase().endsWith('global-metadata.dat')
        );
        if (!metaEntry) {
          throw new Error(
            'No se encontró assets/bin/Data/Managed/Metadata/global-metadata.dat dentro de este APK.'
          );
        }
        const metaBuffer = await metaEntry.async('arraybuffer');
        setAnalysis(analyzeGlobalMetadataBuffer(metaEntry.name, metaBuffer));
      } else {
        throw new Error(
          'Formato no compatible. Sube dump.cs, global-metadata.dat o base.apk.'
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo analizar el archivo seleccionado.'
      );
    } finally {
      setLoading(false);
    }
  };

  const applyClassBinding = (
    match: DiscoveredClassMatch,
    role: 'player' | 'color' | 'cosmetics',
    specificMethod?: string
  ) => {
    const pickedMethod =
      specificMethod ??
      match.methods.find((m) =>
        role === 'color'
          ? m.toLowerCase().includes('color')
          : role === 'cosmetics'
          ? m.toLowerCase().includes('cosmetic') ||
            m.toLowerCase().includes('equip') ||
            m.toLowerCase().includes('apply')
          : m === 'Update'
      ) ??
      match.methods[0] ??
      '';

    onChange((prev) => {
      if (role === 'player') {
        return {
          ...prev,
          il2cpp: {
            ...prev.il2cpp,
            playerNamespace: match.namespaceName,
            playerClass: match.className,
          },
        };
      }
      if (role === 'color') {
        return {
          ...prev,
          il2cpp: {
            ...prev.il2cpp,
            colorClass: match.className,
            colorMethod: pickedMethod || prev.il2cpp.colorMethod,
          },
        };
      }
      return {
        ...prev,
        il2cpp: {
          ...prev.il2cpp,
          cosmeticsClass: match.className,
          cosmeticsMethod: pickedMethod || prev.il2cpp.cosmeticsMethod,
        },
      };
    });

    setFeedbackMsg(
      `Binding actualizado (${role}): ${match.className}${pickedMethod ? `::${pickedMethod}` : ''}`
    );
  };

  const addCosmeticFromDiscovery = (objectName: string) => {
    const clean = objectName.trim();
    if (!clean) return;
    onChange((prev) => {
      if (
        prev.hooks.cosmeticsChanger.items.some(
          (i) => i.unityObjectName.toLowerCase() === clean.toLowerCase()
        )
      ) {
        return prev;
      }
      return {
        ...prev,
        hooks: {
          ...prev.hooks,
          cosmeticsChanger: {
            ...prev.hooks.cosmeticsChanger,
            items: [
              ...prev.hooks.cosmeticsChanger.items,
              {
                id: `${Date.now()}-${clean}`,
                name: clean,
                category: 'Cabeza',
                unityObjectName: clean,
              },
            ],
          },
        },
      };
    });
    setFeedbackMsg(`Accesorio "${clean}" añadido al Mod Menu.`);
  };

  const filteredClasses = useMemo(() => {
    if (!analysis) return [];
    const q = searchTerm.trim().toLowerCase();
    return analysis.classes.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.className.toLowerCase().includes(q) ||
        c.namespaceName.toLowerCase().includes(q) ||
        c.methods.some((m) => m.toLowerCase().includes(q)) ||
        c.fields.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [analysis, searchTerm, categoryFilter]);

  const filteredIdentifiers = useMemo(() => {
    if (!analysis) return [];
    const q = searchTerm.trim().toLowerCase();
    return analysis.relevantIdentifiers.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return item.text.toLowerCase().includes(q);
    });
  }, [analysis, searchTerm, categoryFilter]);

  const filteredLiterals = useMemo(() => {
    if (!analysis) return [];
    const q = searchTerm.trim().toLowerCase();
    return analysis.relevantLiterals.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return item.text.toLowerCase().includes(q);
    });
  }, [analysis, searchTerm, categoryFilter]);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
          Extractor automático y Analizador IL2CPP para {project.packageId}
        </h2>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Extrae automáticamente el APK, <span className="font-mono">libil2cpp.so</span> y{' '}
          <span className="font-mono">global-metadata.dat</span> desde tu Meta Quest 3S, e impórtalos aquí para confirmar los nombres exactos de clases y métodos en <span className="font-mono">{project.packageId}</span>.
        </p>
      </div>

      {/* Step 1: Automatic Extraction Script */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              01. Script extractor automático desde Meta Quest 3S
            </h3>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl">
              Conecta el visor por USB-C y ejecuta <span className="font-mono">extract-il2cpp.bat</span>: abrirá <span className="font-mono">{project.packageId}</span>, extraerá <span className="font-mono">runtime_dump.cs</span> (o <span className="font-mono">dump.cs</span>) y lo enviará directo a este estudio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowScriptCode((v) => !v)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {showScriptCode ? 'Ocultar script' : 'Ver script PowerShell'}
            </button>

            <button
              type="button"
              onClick={handleCopyScript}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              {copiedScript ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedScript ? 'Copiado' : 'Copiar .ps1'}
            </button>

            <button
              type="button"
              onClick={() => downloadExtractorZip(project)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Descargar extractor (.zip)
            </button>
          </div>
        </div>

        {showScriptCode && (
          <pre className="p-4 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto max-h-72">
            <code>{scriptContent}</code>
          </pre>
        )}
      </section>

      {/* Step 2: File Import & Analysis */}
      <section className="space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            02. Importar y analizar archivos extraídos
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Acepta <span className="font-mono">runtime_dump.cs</span>, <span className="font-mono">dump.cs</span>, <span className="font-mono">global-metadata.dat</span> o <span className="font-mono">base.apk</span>.
          </p>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = e.dataTransfer.files[0];
            if (dropped) void handleAnalyzeFile(dropped);
          }}
          className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-emerald-600/60 transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".cs,.txt,.dat,.apk,.zip"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (picked) void handleAnalyzeFile(picked);
            }}
          />
          <FileCode2 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-900">
            Arrastra aquí <span className="font-mono">runtime_dump.cs</span>, <span className="font-mono">dump.cs</span>, <span className="font-mono">global-metadata.dat</span> o <span className="font-mono">base.apk</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Todo el análisis binario y de texto se ejecuta localmente en tu navegador.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleSyncFromQuestBridge()}
              disabled={syncingBridge}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncingBridge ? 'animate-spin' : ''}`} />
              {syncingBridge ? 'Sincronizando desde Quest 3S...' : 'Importar automático desde Quest 3S'}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {loading ? 'Analizando archivo...' : 'Seleccionar archivo manualmente'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {feedbackMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900">
            {feedbackMsg}
          </div>
        )}

        {analysis && (
          <div className="space-y-5">
            {/* Summary + Filters */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-600 tabular-nums space-y-0.5">
                <div className="text-sm font-semibold text-slate-900">
                  {analysis.fileName}
                </div>
                <div>
                  Tipo: <span className="font-mono">{analysis.sourceType}</span>
                  {analysis.metadataVersion !== undefined &&
                    ` · IL2CPP v${analysis.metadataVersion}`}
                  {' · '}
                  {(analysis.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB
                  {' · '}
                  {analysis.sourceType === 'dump.cs'
                    ? `${analysis.classes.length} clases relevantes`
                    : `${analysis.relevantIdentifiers.length} símbolos y ${analysis.relevantLiterals.length} literales`}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {analysis.sourceType === 'dump.cs' && analysis.classes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => autoApplyBestBindings(analysis)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Auto-aplicar mejores clases
                  </button>
                )}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filtrar (ej. Color, Hat, Rig)..."
                    className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg w-56 focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      ['all', 'Todos'],
                      ['color', 'Color'],
                      ['cosmetics', 'Accesorios'],
                      ['player', 'Jugador'],
                      ['network', 'Red'],
                    ] as [CategoryFilter, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCategoryFilter(id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        categoryFilter === id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* dump.cs Classes View */}
            {analysis.sourceType === 'dump.cs' && (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                {filteredClasses.length === 0 ? (
                  <div className="p-6 text-sm text-slate-500 text-center">
                    No hay clases que coincidan con el filtro actual.
                  </div>
                ) : (
                  filteredClasses.slice(0, 60).map((match, idx) => (
                    <div
                      key={`${match.namespaceName}-${match.className}-${idx}`}
                      className="p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-mono font-semibold text-slate-900">
                            {match.namespaceName ? `${match.namespaceName}::` : ''}
                            {match.className}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Categoría: {match.category} · {match.methods.length} métodos ·{' '}
                            {match.fields.length} campos
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => applyClassBinding(match, 'player')}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                          >
                            Usar como Player
                          </button>
                          <button
                            type="button"
                            onClick={() => applyClassBinding(match, 'color')}
                            className="px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded cursor-pointer"
                          >
                            Usar para Color
                          </button>
                          <button
                            type="button"
                            onClick={() => applyClassBinding(match, 'cosmetics')}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
                          >
                            Usar para Accesorios
                          </button>
                        </div>
                      </div>

                      {match.methods.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 text-xs font-mono">
                          {match.methods.map((method) => (
                            <button
                              key={method}
                              type="button"
                              onClick={() =>
                                applyClassBinding(
                                  match,
                                  match.category === 'cosmetics'
                                    ? 'cosmetics'
                                    : match.category === 'color'
                                    ? 'color'
                                    : 'player',
                                  method
                                )
                              }
                              title="Clic para asignar este método al binding"
                              className="px-2 py-0.5 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 rounded text-slate-700 cursor-pointer"
                            >
                              {method}()
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* global-metadata.dat View */}
            {analysis.sourceType === 'global-metadata.dat' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">
                    Clases, métodos y campos detectados ({filteredIdentifiers.length})
                  </div>
                  <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
                    {filteredIdentifiers.map((item) => (
                      <div
                        key={item.text}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-slate-900 truncate">
                            {item.text}
                          </div>
                          <div className="text-slate-500">{item.category}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.category === 'color' && (
                            <button
                              type="button"
                              onClick={() => {
                                onChange((prev) => ({
                                  ...prev,
                                  il2cpp: { ...prev.il2cpp, colorMethod: item.text },
                                }));
                                setFeedbackMsg(`Método de color asignado: ${item.text}`);
                              }}
                              className="px-2 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded cursor-pointer"
                            >
                              Método Color
                            </button>
                          )}
                          {item.category === 'cosmetics' && (
                            <button
                              type="button"
                              onClick={() => addCosmeticFromDiscovery(item.text)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Añadir Accesorio
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 text-sm font-semibold text-slate-900 border-b border-slate-200">
                    Cadenas de texto del juego / IDs de objetos ({filteredLiterals.length})
                  </div>
                  <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
                    {filteredLiterals.length === 0 ? (
                      <div className="p-6 text-xs text-slate-500 text-center">
                        No se encontraron literales coincidentes con el filtro.
                      </div>
                    ) : (
                      filteredLiterals.map((lit) => (
                        <div
                          key={lit.text}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-slate-900 truncate">
                              {lit.text}
                            </div>
                            <div className="text-slate-500">{lit.category}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => addCosmeticFromDiscovery(lit.text)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            Añadir al Menú
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
