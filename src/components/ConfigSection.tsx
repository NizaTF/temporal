import React, { useState } from 'react';
import { Plus, Trash2, Info } from 'lucide-react';
import { GAME_PRESETS } from '../data/presets';
import { ModDependency, ModLoaderType, QmodProjectConfig } from '../types/qmod';
import { sanitizeModId } from '../utils/qmodGenerator';

interface ConfigSectionProps {
  project: QmodProjectConfig;
  onChange: (updater: (prev: QmodProjectConfig) => QmodProjectConfig) => void;
}

export const ConfigSection: React.FC<ConfigSectionProps> = ({ project, onChange }) => {
  const [newDepId, setNewDepId] = useState('');
  const [newDepVersion, setNewDepVersion] = useState('^0.1.0');

  const selectedPreset =
    GAME_PRESETS.find((p) => p.id === project.presetId) ?? GAME_PRESETS[0];

  const handleSelectPreset = (presetId: string) => {
    const preset = GAME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const [ns, cls] = preset.playerClass.includes('::')
      ? preset.playerClass.split('::')
      : ['', preset.playerClass];
    onChange((prev) => ({
      ...prev,
      presetId: preset.id,
      packageId: preset.packageId,
      packageVersion: preset.packageVersion,
      il2cpp: {
        ...prev.il2cpp,
        playerNamespace: ns,
        playerClass: cls,
      },
    }));
  };

  const handleAddDependency = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newDepId.trim();
    if (!cleanId) return;
    const dep: ModDependency = {
      id: cleanId,
      versionRange: newDepVersion.trim() || '^0.1.0',
    };
    onChange((prev) => ({
      ...prev,
      dependencies: [...prev.dependencies, dep],
    }));
    setNewDepId('');
    setNewDepVersion('^0.1.0');
  };

  const handleRemoveDependency = (index: number) => {
    onChange((prev) => ({
      ...prev,
      dependencies: prev.dependencies.filter((_, i) => i !== index),
    }));
  };

  const handleUpdateDependency = (
    index: number,
    field: keyof ModDependency,
    value: string
  ) => {
    onChange((prev) => ({
      ...prev,
      dependencies: prev.dependencies.map((d, i) =>
        i === index ? { ...d, [field]: value } : d
      ),
    }));
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            01. Juego objetivo en Meta Quest 3S
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Elige la plantilla base del juego de monos VR o define manualmente el Package ID de tu APK Unity IL2CPP.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {GAME_PRESETS.map((preset) => {
            const active = project.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-50/70 border-emerald-600 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {preset.label}
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500 truncate">
                  {preset.packageId}
                </div>
                <div className="mt-2 text-xs text-slate-600 leading-relaxed">
                  {preset.playerClass}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-slate-100/80 border border-slate-200 rounded-lg px-3.5 py-2.5">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>{selectedPreset.notes}</span>
        </div>
      </section>

      <hr className="border-slate-200" />

      <section className="space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            02. Identidad del paquete .qmod y entorno NDK
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Estos metadatos alimentan tanto el manifiesto mod.json como qpm.json y CMakeLists.txt para compilar en arm64-v8a.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-xl p-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nombre visible del mod
            </label>
            <input
              type="text"
              value={project.modName}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, modName: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              placeholder="Ej. Monke Quest 3S Kit"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ID del mod (sin espacios)
            </label>
            <input
              type="text"
              value={project.modId}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, modId: e.target.value }))
              }
              onBlur={(e) =>
                onChange((prev) => ({
                  ...prev,
                  modId: sanitizeModId(e.target.value),
                }))
              }
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              placeholder="monke-quest3s-kit"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Autor
            </label>
            <input
              type="text"
              value={project.author}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, author: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              placeholder="TuAliasVR"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Versión del mod (SemVer)
            </label>
            <input
              type="text"
              value={project.version}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, version: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              placeholder="1.0.0"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Package ID del juego (Android)
            </label>
            <input
              type="text"
              value={project.packageId}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, packageId: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              placeholder="com.AnotherAxiom.GorillaTag"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Versión objetivo del juego
            </label>
            <input
              type="text"
              value={project.packageVersion}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, packageVersion: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              placeholder="1.1.78"
            />
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Descripción breve
            </label>
            <input
              type="text"
              value={project.description}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Cargador (Modloader)
            </label>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['Scotland2', 'QuestLoader'] as ModLoaderType[]).map((loader) => (
                <button
                  key={loader}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({ ...prev, modloader: loader }))
                  }
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    project.modloader === loader
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {loader}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Estándar C++ y NDK
            </label>
            <div className="flex items-center gap-2">
              <select
                value={project.cppStandard}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    cppStandard: e.target.value as 'c++20' | 'c++23',
                  }))
                }
                className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
              >
                <option value="c++20">C++20</option>
                <option value="c++23">C++23</option>
              </select>
              <select
                value={project.ndkVersion}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    ndkVersion: e.target.value as 'r26d' | 'r27b',
                  }))
                }
                className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
              >
                <option value="r26d">NDK r26d</option>
                <option value="r27b">NDK r27b</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col justify-end gap-2.5">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={project.useLateLoad}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, useLateLoad: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Cargar en lateModFiles (IL2CPP listo)</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={project.isLibrary}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, isLibrary: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>Empaquetar como librería compartida</span>
            </label>
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            03. Dependencias nativas (QPM / mod.json)
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Paquetes requeridos en tiempo de compilación y ejecución dentro de Meta Quest 3S.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">ID del paquete</th>
                  <th className="py-2.5 px-4">Rango SemVer</th>
                  <th className="py-2.5 px-4">URL descarga (opcional)</th>
                  <th className="py-2.5 px-4 text-right w-20">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {project.dependencies.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-4 text-center text-slate-500">
                      No hay dependencias declaradas. Añade al menos scotland2 o beatsaber-hook abajo.
                    </td>
                  </tr>
                ) : (
                  project.dependencies.map((dep, idx) => (
                    <tr key={`${dep.id}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={dep.id}
                          onChange={(e) =>
                            handleUpdateDependency(idx, 'id', e.target.value)
                          }
                          className="w-full px-2.5 py-1 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-emerald-600"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={dep.versionRange}
                          onChange={(e) =>
                            handleUpdateDependency(idx, 'versionRange', e.target.value)
                          }
                          className="w-32 px-2.5 py-1 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:border-emerald-600"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={dep.downloadIfMissing ?? ''}
                          onChange={(e) =>
                            handleUpdateDependency(
                              idx,
                              'downloadIfMissing',
                              e.target.value
                            )
                          }
                          placeholder="https://github.com/..."
                          className="w-full px-2.5 py-1 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-emerald-600"
                        />
                      </td>
                      <td className="py-2 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveDependency(idx)}
                          aria-label={`Eliminar ${dep.id}`}
                          className="inline-flex items-center justify-center p-1.5 text-slate-500 hover:text-red-600 rounded hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddDependency}
            className="flex flex-wrap items-center gap-3 p-3.5 bg-slate-50 border-t border-slate-200"
          >
            <input
              type="text"
              value={newDepId}
              onChange={(e) => setNewDepId(e.target.value)}
              placeholder="Nuevo paquete (ej. sombrero)"
              className="flex-1 min-w-44 px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
            <input
              type="text"
              value={newDepVersion}
              onChange={(e) => setNewDepVersion(e.target.value)}
              placeholder="^0.1.0"
              className="w-32 px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Añadir dependencia
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
