import React, { useRef, useState } from 'react';
import {
  Code2,
  Plus,
  Trash2,
  Upload,
  Sparkles,
  Eye,
  Hand,
  Radio,
  ShieldCheck,
  Maximize2,
  Palette,
  Activity,
  Zap,
} from 'lucide-react';
import { CosmeticItem, QmodProjectConfig } from '../types/qmod';
import { generateMainCpp } from '../utils/qmodGenerator';
import {
  DiscoveredClassMatch,
  parseDumpCsForGillaHooks,
} from '../utils/dumpCsParser';

interface HooksSectionProps {
  project: QmodProjectConfig;
  onChange: (updater: (prev: QmodProjectConfig) => QmodProjectConfig) => void;
  onOpenCodeEditor: () => void;
}

export const HooksSection: React.FC<HooksSectionProps> = ({
  project,
  onChange,
  onOpenCodeEditor,
}) => {
  const { hooks, il2cpp } = project;
  const dumpInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive preview state for the multi-tab VR wrist menu mockup
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewTab, setPreviewTab] = useState<
    'colors' | 'vision' | 'arms' | 'haptics' | 'room'
  >('colors');
  const [previewColorHex, setPreviewColorHex] = useState(
    hooks.colorChanger.presets[0]?.hex ?? '#10b981'
  );
  const [previewRainbow, setPreviewRainbow] = useState(false);
  const [previewChameleon, setPreviewChameleon] = useState(false);
  const [previewNightVision, setPreviewNightVision] = useState(
    hooks.visualMods?.nightVision ?? false
  );
  const [previewClearFog, setPreviewClearFog] = useState(
    hooks.visualMods?.clearFog ?? true
  );
  const [previewFovIndex, setPreviewFovIndex] = useState(1);
  const [previewAirPlatforms, setPreviewAirPlatforms] = useState(
    hooks.airPlatforms?.enabled ?? true
  );
  const [previewArmIndex, setPreviewArmIndex] = useState(1);
  const [previewLowGravity, setPreviewLowGravity] = useState(false);
  const [previewRadar, setPreviewRadar] = useState(true);
  const [previewEquipped, setPreviewEquipped] = useState<Record<string, boolean>>({});

  // Form states for adding colors & cosmetics
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#06b6d4');
  const [newCosmeticName, setNewCosmeticName] = useState('');
  const [newCosmeticCat, setNewCosmeticCat] =
    useState<CosmeticItem['category']>('Cabeza');
  const [newCosmeticObj, setNewCosmeticObj] = useState('');

  // dump.cs discovery state
  const [discoveredClasses, setDiscoveredClasses] = useState<DiscoveredClassMatch[]>([]);
  const [dumpStatus, setDumpStatus] = useState<string | null>(null);

  const generatedCpp = generateMainCpp(project);

  const handleAddColor = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newColorName.trim();
    if (!name) return;
    onChange((prev) => ({
      ...prev,
      hooks: {
        ...prev.hooks,
        colorChanger: {
          ...prev.hooks.colorChanger,
          presets: [
            ...prev.hooks.colorChanger.presets,
            { id: `${Date.now()}`, name, hex: newColorHex },
          ],
        },
      },
    }));
    setNewColorName('');
  };

  const handleRemoveColor = (id: string) => {
    onChange((prev) => ({
      ...prev,
      hooks: {
        ...prev.hooks,
        colorChanger: {
          ...prev.hooks.colorChanger,
          presets: prev.hooks.colorChanger.presets.filter((c) => c.id !== id),
        },
      },
    }));
  };

  const handleAddCosmetic = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCosmeticName.trim();
    const unityObjectName = newCosmeticObj.trim() || name.replace(/\s+/g, '');
    if (!name) return;
    onChange((prev) => ({
      ...prev,
      hooks: {
        ...prev.hooks,
        cosmeticsChanger: {
          ...prev.hooks.cosmeticsChanger,
          items: [
            ...prev.hooks.cosmeticsChanger.items,
            {
              id: `${Date.now()}`,
              name,
              category: newCosmeticCat,
              unityObjectName,
            },
          ],
        },
      },
    }));
    setNewCosmeticName('');
    setNewCosmeticObj('');
  };

  const handleRemoveCosmetic = (id: string) => {
    onChange((prev) => ({
      ...prev,
      hooks: {
        ...prev.hooks,
        cosmeticsChanger: {
          ...prev.hooks.cosmeticsChanger,
          items: prev.hooks.cosmeticsChanger.items.filter((i) => i.id !== id),
        },
      },
    }));
  };

  const handleDumpFile = async (file: File) => {
    const text = await file.text();
    const matches = parseDumpCsForGillaHooks(text);
    setDiscoveredClasses(matches);
    setDumpStatus(
      matches.length > 0
        ? `Se encontraron ${matches.length} clases relevantes en ${file.name}.`
        : `No se encontraron clases obvias de Color/Cosméticos en ${file.name}.`
    );
  };

  const applyDiscoveredClass = (match: DiscoveredClassMatch) => {
    const firstMethod = match.methods[0] ?? '';
    onChange((prev) => {
      if (match.category === 'color') {
        return {
          ...prev,
          il2cpp: {
            ...prev.il2cpp,
            colorClass: match.className,
            colorMethod:
              match.methods.find((m) => m.toLowerCase().includes('color')) ??
              firstMethod,
          },
        };
      }
      if (match.category === 'cosmetics') {
        return {
          ...prev,
          il2cpp: {
            ...prev.il2cpp,
            cosmeticsClass: match.className,
            cosmeticsMethod:
              match.methods.find(
                (m) =>
                  m.toLowerCase().includes('cosmetic') ||
                  m.toLowerCase().includes('equip') ||
                  m.toLowerCase().includes('apply')
              ) ?? firstMethod,
          },
        };
      }
      return {
        ...prev,
        il2cpp: {
          ...prev.il2cpp,
          playerNamespace: match.namespaceName,
          playerClass: match.className,
        },
      };
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Menú 3D de Color en Brazo para {project.packageId}
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Configura un menú seguro en tu brazo izquierdo para cambiar colores RGB y Rainbow en Meta Quest 3S sin afectar la física ni enviar spam a Photon.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCodeEditor}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Code2 className="w-4 h-4" />
          Ver código C++20 generado
        </button>
      </div>

      {/* Top Grid: Wrist Menu Controls + Live Interactive VR Menu Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-6">
          {/* Wrist Menu Settings */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  01. Controles del Menú en Muñeca (Quest 3S Touch Plus)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  El panel aparece anclado al mando seleccionado y se toca físicamente con el dedo contrario.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    hooks: {
                      ...prev.hooks,
                      wristMenu: {
                        ...prev.hooks.wristMenu,
                        enabled: !prev.hooks.wristMenu.enabled,
                      },
                    },
                  }))
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hooks.wristMenu.enabled
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {hooks.wristMenu.enabled ? 'Menú Activo' : 'Desactivado'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Título en el visor
                </label>
                <input
                  type="text"
                  value={hooks.wristMenu.menuTitle}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        wristMenu: {
                          ...prev.hooks.wristMenu,
                          menuTitle: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tamaño del Menú en Brazo
                </label>
                <select
                  value={hooks.wristMenu.menuScale || 'large'}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        wristMenu: {
                          ...prev.hooks.wristMenu,
                          menuScale: e.target.value as 'normal' | 'large' | 'extra_large',
                        },
                      },
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg font-medium text-slate-800"
                >
                  <option value="large">Grande (Recomendado Quest 3S)</option>
                  <option value="extra_large">Extra Grande (Alta visibilidad)</option>
                  <option value="normal">Normal (Compacto)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Botón Abrir / Elegir
                </label>
                <select
                  value={hooks.wristMenu.toggleButton}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        wristMenu: {
                          ...prev.hooks.wristMenu,
                          toggleButton: e.target.value as
                            | 'Y'
                            | 'X'
                            | 'Menu'
                            | 'GripPlusTrigger',
                        },
                      },
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Y">Botón Y (Izq)</option>
                  <option value="X">Botón X (Izq)</option>
                  <option value="Menu">Botón Menu (Izq)</option>
                  <option value="GripPlusTrigger">Grip + Gatillo Izq</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Botón Cambiar Pestaña
                </label>
                <select
                  value={hooks.wristMenu.tabSwitchButton || 'X'}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        wristMenu: {
                          ...prev.hooks.wristMenu,
                          tabSwitchButton: e.target.value as 'X' | 'A' | 'Menu' | 'Grip',
                        },
                      },
                    }))
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                >
                  <option value="X">Botón X (Izq)</option>
                  <option value="A">Botón A (Der)</option>
                  <option value="Menu">Botón Menú</option>
                  <option value="Grip">Grip Secundario</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-slate-700">Mano del menú:</span>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['left', 'right'] as const).map((hand) => (
                    <button
                      key={hand}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          hooks: {
                            ...prev.hooks,
                            wristMenu: { ...prev.hooks.wristMenu, hand },
                          },
                        }))
                      }
                      className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                        hooks.wristMenu.hand === hand
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      {hand === 'left' ? 'Mano Izquierda' : 'Mano Derecha'}
                    </button>
                  ))}
                </div>
              </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hooks.wristMenu.hapticFeedback}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    hooks: {
                      ...prev.hooks,
                      wristMenu: {
                        ...prev.hooks.wristMenu,
                        hapticFeedback: e.target.checked,
                      },
                    },
                  }))
                }
                className="w-4 h-4 rounded border-slate-300 text-emerald-700"
              />
              <span>Vibración háptica en Touch Plus al pulsar botones en VR</span>
            </label>
            </div>
          </section>

          {/* Color Changer Section */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  02. Selector de Colores RGB en Brazo (Sincronización Multijugador)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sincroniza tu color en vivo en salas públicas y privadas mediante GorillaTagger::UpdateColor y myVRRig.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hooks.colorChanger.rainbowMode}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        colorChanger: {
                          ...prev.hooks.colorChanger,
                          rainbowMode: e.target.checked,
                        },
                      },
                    }))
                  }
                  className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                />
                <span>Incluir botón Rainbow</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 border border-emerald-200 rounded-lg px-3.5 py-2.5 text-xs">
              <div>
                <span className="font-semibold text-emerald-950">
                  {hooks.colorChanger.syncOverPhoton
                    ? 'Sincronización Multijugador Activa (Visible para todos los jugadores)'
                    : 'Modo Seguro Local (0 RPCs a Photon · No baneable)'}
                </span>
                <p className="text-emerald-800 mt-0.5">
                  {hooks.colorChanger.syncOverPhoton
                    ? 'Transmite tu color en tiempo real a toda la sala mediante GorillaTagger::UpdateColor y myVRRig. Cuenta con rate-limit inteligente de 0.85s en modos continuos para no saturar la red y evitar bans.'
                    : 'Solo cambia tu mono localmente (InitializeNoobMaterialLocal) para evitar cualquier reporte o bloqueo.'}
                </p>
              </div>
              <label className="flex items-center gap-2 font-medium text-emerald-950 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={hooks.colorChanger.syncOverPhoton}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        colorChanger: {
                          ...prev.hooks.colorChanger,
                          syncOverPhoton: e.target.checked,
                        },
                      },
                    }))
                  }
                  className="w-4 h-4 rounded border-emerald-400 text-emerald-700"
                />
                <span>Sincronizar en Multijugador (Visible en sala)</span>
              </label>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {hooks.colorChanger.presets.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm bg-white"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-5 h-5 rounded border border-slate-300 shrink-0"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span className="font-medium text-slate-900 truncate">
                      {preset.name}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {preset.hex}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveColor(preset.id)}
                    aria-label={`Eliminar color ${preset.name}`}
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddColor} className="flex flex-wrap items-center gap-2.5">
              <input
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="w-9 h-9 rounded border border-slate-300 cursor-pointer"
                aria-label="Selector de color nuevo"
              />
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                placeholder="Nombre del color (ej. Neón Cian)"
                className="flex-1 min-w-44 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Añadir color
              </button>
            </form>
          </section>

          {/* Section 03: Visual & Comfort Mods (100% Unbannable) */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-emerald-600" />
                  03. Pestaña Visión &amp; Mundo (100% Seguro · Sin Ban)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ajustes en motor Unity local (RenderSettings y Camera) que no envían paquetes a Photon.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={hooks.visualMods?.nightVision ?? false}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        visualMods: {
                          ...prev.hooks.visualMods,
                          nightVision: e.target.checked,
                        },
                      },
                    }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-emerald-700"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">Visión Nocturna (Night Vision)</span>
                  <span className="text-[11px] text-slate-500">Ilumina cuevas y mapas oscuros subiendo la luz ambiente local en tu visor.</span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={hooks.visualMods?.clearFog ?? true}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        visualMods: {
                          ...prev.hooks.visualMods,
                          clearFog: e.target.checked,
                        },
                      },
                    }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-emerald-700"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">Quitar Niebla &amp; Boost FPS</span>
                  <span className="text-[11px] text-slate-500">Desactiva la niebla densa para ver todo el bosque con nitidez y aumentar fluidez.</span>
                </div>
              </label>
            </div>
          </section>

          {/* Section 04: Assisted Physics & Haptic Radar */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Hand className="w-4 h-4 text-emerald-600" />
                  04. Pestaña Brazos, Plataformas &amp; Radar Táctil
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Soporte físico local y alerta háptica para jugar con amigos en salas públicas con total tranquilidad.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={hooks.airPlatforms?.enabled ?? true}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      hooks: {
                        ...prev.hooks,
                        airPlatforms: {
                          ...prev.hooks.airPlatforms,
                          enabled: e.target.checked,
                        },
                      },
                    }))
                  }
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-emerald-700"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">Plataformas de Aire (Grip Opuesto)</span>
                  <span className="text-[11px] text-slate-500">Crea una plataforma bajo la mano contraria al pulsar Grip para descansar los brazos.</span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={true}
                  readOnly
                  className="w-4 h-4 mt-0.5 rounded border-slate-300 text-emerald-700"
                />
                <div>
                  <span className="text-xs font-semibold text-slate-900 block">Radar de Lava / Tagger Cercano</span>
                  <span className="text-[11px] text-slate-500">Vibración suave en Touch Plus si un mono infectado se acerca a menos de 4.5 metros.</span>
                </div>
              </label>
            </div>
          </section>

          {/* Cosmetics / Accessories Section (Optional) */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  05. Accesorios y Cosméticos (Opcional)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Déjalo desactivado para empezar sencillo y seguro solo con el menú de colores.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    hooks: {
                      ...prev.hooks,
                      cosmeticsChanger: {
                        ...prev.hooks.cosmeticsChanger,
                        enabled: !prev.hooks.cosmeticsChanger.enabled,
                      },
                    },
                  }))
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hooks.cosmeticsChanger.enabled
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {hooks.cosmeticsChanger.enabled ? 'Activado' : 'Desactivado (Solo colores)'}
              </button>
            </div>

            {hooks.cosmeticsChanger.enabled && (
              <>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hooks.cosmeticsChanger.fallbackGameObjectSearch}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        hooks: {
                          ...prev.hooks,
                          cosmeticsChanger: {
                            ...prev.hooks.cosmeticsChanger,
                            fallbackGameObjectSearch: e.target.checked,
                          },
                        },
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                  />
                  <span>Activar respaldo GameObject::Find</span>
                </label>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <th className="py-2 px-3">Nombre en Menú</th>
                    <th className="py-2 px-3">Ranura</th>
                    <th className="py-2 px-3">Objeto / ID Unity</th>
                    <th className="py-2 px-3 text-right w-14">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hooks.cosmeticsChanger.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {item.name}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600">
                        {item.category}
                      </td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-700">
                        {item.unityObjectName}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveCosmetic(item.id)}
                          aria-label={`Eliminar ${item.name}`}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleAddCosmetic}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
            >
              <input
                type="text"
                value={newCosmeticName}
                onChange={(e) => setNewCosmeticName(e.target.value)}
                placeholder="Nombre visible (ej. Gorra Roja)"
                className="sm:col-span-4 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
              />
              <select
                value={newCosmeticCat}
                onChange={(e) =>
                  setNewCosmeticCat(e.target.value as CosmeticItem['category'])
                }
                className="sm:col-span-3 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="Cabeza">Cabeza</option>
                <option value="Cara">Cara</option>
                <option value="Cuerpo">Cuerpo</option>
                <option value="Mano">Mano</option>
              </select>
              <input
                type="text"
                value={newCosmeticObj}
                onChange={(e) => setNewCosmeticObj(e.target.value)}
                placeholder="ID / GameObject (ej. RedCap)"
                className="sm:col-span-3 px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Añadir
              </button>
            </form>
              </>
            )}
          </section>
        </div>

        {/* Right Column: Interactive VR Menu Simulator */}
        <div className="xl:col-span-5 space-y-5">
          <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">
                  Simulador interactivo del Menú VR
                </div>
                <div className="text-xs text-slate-400">
                  Mano {hooks.wristMenu.hand === 'left' ? 'izquierda' : 'derecha'} · Botón{' '}
                  {hooks.wristMenu.toggleButton}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen((v) => !v)}
                className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg cursor-pointer"
              >
                {previewOpen
                  ? `Cerrar (${hooks.wristMenu.toggleButton})`
                  : `Abrir (${hooks.wristMenu.toggleButton})`}
              </button>
            </div>

            {previewOpen ? (
              <div className="mx-auto w-full max-w-sm bg-slate-950 border border-slate-700 rounded-xl p-4 space-y-3.5 shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-sm font-semibold text-white tracking-wide">
                      {hooks.wristMenu.menuTitle || 'Monke Wrist Studio'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-800/80">
                      Quest 3S
                    </span>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border border-slate-600 ${
                        previewRainbow
                          ? 'bg-gradient-to-tr from-rose-500 via-amber-400 to-emerald-400'
                          : previewChameleon
                          ? 'bg-gradient-to-r from-cyan-400 to-pink-500 animate-pulse'
                          : ''
                      }`}
                      style={
                        !previewRainbow && !previewChameleon
                          ? { backgroundColor: previewColorHex }
                          : undefined
                      }
                      title="Color actual del mono"
                    />
                  </div>
                </div>

                {/* 5-Tab Segmented Selector */}
                <div className="grid grid-cols-5 gap-1 p-1 bg-slate-900 rounded-lg text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('colors')}
                    className={`py-1.5 px-1 rounded-md text-center transition-colors cursor-pointer truncate ${
                      previewTab === 'colors'
                        ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Color
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('vision')}
                    className={`py-1.5 px-1 rounded-md text-center transition-colors cursor-pointer truncate ${
                      previewTab === 'vision'
                        ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Visión
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('arms')}
                    className={`py-1.5 px-1 rounded-md text-center transition-colors cursor-pointer truncate ${
                      previewTab === 'arms'
                        ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Brazos
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('haptics')}
                    className={`py-1.5 px-1 rounded-md text-center transition-colors cursor-pointer truncate ${
                      previewTab === 'haptics'
                        ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Radar
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('room')}
                    className={`py-1.5 px-1 rounded-md text-center transition-colors cursor-pointer truncate ${
                      previewTab === 'room'
                        ? 'bg-emerald-700 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Sala
                  </button>
                </div>

                {/* Tab 0: Colores */}
                {previewTab === 'colors' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-0.5">
                      {hooks.colorChanger.presets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setPreviewRainbow(false);
                            setPreviewChameleon(false);
                            setPreviewColorHex(preset.hex);
                          }}
                          className={`flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            !previewRainbow && !previewChameleon && previewColorHex === preset.hex
                              ? 'bg-slate-800 border-emerald-500 text-white ring-1 ring-emerald-500/50'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">{preset.name}</span>
                          <span
                            className="w-3 h-3 rounded-sm border border-slate-600 shrink-0"
                            style={{ backgroundColor: preset.hex }}
                          />
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewRainbow((r) => !r);
                          setPreviewChameleon(false);
                        }}
                        className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          previewRainbow
                            ? 'bg-emerald-700 border-emerald-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        Rainbow: {previewRainbow ? 'ON' : 'OFF'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPreviewChameleon((c) => !c);
                          setPreviewRainbow(false);
                        }}
                        className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          previewChameleon
                            ? 'bg-emerald-700 border-emerald-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <Zap className="w-3 h-3" />
                        Camaleón: {previewChameleon ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="text-[11px] text-slate-300 bg-slate-900/90 px-2.5 py-1.5 rounded border border-slate-800 flex items-center justify-between">
                      <span className="text-slate-400">Red Multijugador:</span>
                      <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                        ONLINE (Visible en Sala)
                      </span>
                    </div>
                  </div>
                )}

                {/* Tab 1: Visión */}
                {previewTab === 'vision' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setPreviewNightVision((v) => !v)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        previewNightVision
                          ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Eye className="w-3.5 h-3.5" />
                        Visión Nocturna en Cuevas
                      </span>
                      <span className="font-mono text-[11px] font-semibold">
                        {previewNightVision ? 'ON (0.92)' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewClearFog((v) => !v)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        previewClearFog
                          ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span>Quitar Niebla del Bosque (FPS+)</span>
                      <span className="font-mono text-[11px] font-semibold">
                        {previewClearFog ? 'ACTIVO' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewFovIndex((i) => (i + 1) % 3)}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      <span>FOV Gran Angular</span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-400">
                        {['75° (Normal)', '90° (Amplio)', '105° (Extremo)'][previewFovIndex]}
                      </span>
                    </button>

                    <div className="text-[11px] text-slate-400 bg-slate-900/80 px-2.5 py-1.5 rounded border border-slate-800 flex items-center justify-between">
                      <span>Render:</span>
                      <span className="text-emerald-400 font-medium">100% Local · No altera la red</span>
                    </div>
                  </div>
                )}

                {/* Tab 2: Brazos & Física */}
                {previewTab === 'arms' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setPreviewAirPlatforms((v) => !v)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        previewAirPlatforms
                          ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Hand className="w-3.5 h-3.5" />
                        Plataformas de Aire (Grip Opuesto)
                      </span>
                      <span className="font-mono text-[11px] font-semibold">
                        {previewAirPlatforms ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewArmIndex((i) => (i + 1) % 3)}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      <span>Brazos Extendidos</span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-400">
                        {['1.0x (Normal)', '1.15x (Ergonómico)', '1.25x (Largo)'][previewArmIndex]}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewLowGravity((v) => !v)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        previewLowGravity
                          ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span>Gravedad Lunar (-4.9)</span>
                      <span className="font-mono text-[11px] font-semibold">
                        {previewLowGravity ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <div className="text-[11px] text-slate-400 bg-slate-900/80 px-2.5 py-1.5 rounded border border-slate-800 flex items-center justify-between">
                      <span>Control físico:</span>
                      <span className="text-emerald-400 font-medium">Sin colisión en muñeca</span>
                    </div>
                  </div>
                )}

                {/* Tab 3: Háptica & Radar */}
                {previewTab === 'haptics' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setPreviewRadar((v) => !v)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        previewRadar
                          ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Radio className="w-3.5 h-3.5" />
                        Radar Alerta Tagger Lava (&lt; 4.5m)
                      </span>
                      <span className="font-mono text-[11px] font-semibold">
                        {previewRadar ? 'ACTIVO' : 'OFF'}
                      </span>
                    </button>

                    <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 text-xs text-slate-300 space-y-1">
                      <div className="flex items-center justify-between">
                        <span>Háptica HD en Ramas:</span>
                        <span className="text-emerald-400 font-mono font-semibold">ACTIVO</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Vibración al Impulsarse:</span>
                        <span className="text-emerald-400 font-mono font-semibold">ACTIVO</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-400 bg-slate-900/80 px-2.5 py-1.5 rounded border border-slate-800 flex items-center justify-between">
                      <span>Detección:</span>
                      <span className="text-emerald-400 font-medium">Lectura pasiva de distancia</span>
                    </div>
                  </div>
                )}

                {/* Tab 4: Sala & Multijugador */}
                {previewTab === 'room' && (
                  <div className="space-y-2 text-xs">
                    <div className="p-3 bg-slate-900/90 rounded-lg border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Red Multijugador:</span>
                        <span className="font-mono font-semibold text-emerald-400 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                          CONECTADO · Visible en Sala
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Sincronización Photon:</span>
                        <span className="font-mono font-semibold text-emerald-300">GorillaTagger.UpdateColor</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Protección Anti-Ban:</span>
                        <span className="font-mono text-emerald-400">Rate-limit 0.85s (Cero spam)</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Colas Soportadas:</span>
                        <span className="font-mono text-slate-200">DEFAULT / MODDED / PRIVADAS</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Tasa de Refresco:</span>
                        <span className="font-mono font-semibold text-emerald-400">90 FPS Estable (XR2 Gen 2)</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 bg-emerald-950/60 border border-emerald-800/80 rounded-lg text-emerald-300 text-xs">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Sincronización de red legítima: los demás monos ven tus colores sin riesgo de desconexión.</span>
                    </div>
                  </div>
                )}

                {/* Simulated Quest Controller Navigation Bar */}
                <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <button
                    type="button"
                    onClick={() => {
                      const tabs: ('colors' | 'vision' | 'arms' | 'haptics' | 'room')[] = [
                        'colors',
                        'vision',
                        'arms',
                        'haptics',
                        'room',
                      ];
                      const next = tabs[(tabs.indexOf(previewTab) + 1) % tabs.length];
                      setPreviewTab(next);
                    }}
                    className="hover:text-emerald-400 transition-colors cursor-pointer flex items-center gap-1 font-mono font-medium"
                  >
                    [{hooks.wristMenu.tabSwitchButton || 'X'}] Pestaña
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (previewTab === 'colors') {
                        setPreviewRainbow((r) => !r);
                      } else if (previewTab === 'vision') {
                        setPreviewNightVision((v) => !v);
                      } else if (previewTab === 'arms') {
                        setPreviewAirPlatforms((v) => !v);
                      } else if (previewTab === 'haptics') {
                        setPreviewRadar((v) => !v);
                      }
                    }}
                    className="hover:text-emerald-400 transition-colors cursor-pointer flex items-center gap-1 font-mono font-medium"
                  >
                    [{hooks.wristMenu.toggleButton || 'Y'}] Elegir
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewOpen(false)}
                    className="hover:text-emerald-400 transition-colors cursor-pointer font-mono font-medium"
                  >
                    [Grip] Salir
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                Menú oculto en partida. Pulsa &ldquo;Abrir ({hooks.wristMenu.toggleButton})&rdquo; para previsualizar.
              </div>
            )}
          </div>

          {/* IL2CPP Class Bindings + dump.cs Scanner */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Bindings IL2CPP de {project.packageId} (dump.cs)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ajusta los nombres exactos si cambian tras una actualización de Gorilla Tag.
                </p>
              </div>

              <input
                ref={dumpInputRef}
                type="file"
                accept=".cs,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleDumpFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => dumpInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Cargar dump.cs
              </button>
            </div>

            {dumpStatus && (
              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {dumpStatus}
              </div>
            )}

            {discoveredClasses.length > 0 && (
              <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                {discoveredClasses.map((match, idx) => (
                  <div
                    key={`${match.className}-${idx}`}
                    className="px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-medium text-slate-900 truncate">
                        {match.namespaceName ? `${match.namespaceName}::` : ''}
                        {match.className}
                      </div>
                      <div className="text-slate-500 truncate">
                        {match.category} · {match.methods.slice(0, 3).join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyDiscoveredClass(match)}
                      className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800 shrink-0 cursor-pointer"
                    >
                      Usar
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1">Namespace Player</label>
                <input
                  type="text"
                  value={il2cpp.playerNamespace}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      il2cpp: { ...prev.il2cpp, playerNamespace: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Clase Player</label>
                <input
                  type="text"
                  value={il2cpp.playerClass}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      il2cpp: { ...prev.il2cpp, playerClass: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Clase de Color</label>
                <input
                  type="text"
                  value={il2cpp.colorClass}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      il2cpp: { ...prev.il2cpp, colorClass: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Método de Color</label>
                <input
                  type="text"
                  value={il2cpp.colorMethod}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      il2cpp: { ...prev.il2cpp, colorMethod: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Clase Cosméticos</label>
                <input
                  type="text"
                  value={il2cpp.cosmeticsClass}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      il2cpp: { ...prev.il2cpp, cosmeticsClass: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Método Cosméticos</label>
                <input
                  type="text"
                  value={il2cpp.cosmeticsMethod}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      il2cpp: { ...prev.il2cpp, cosmeticsMethod: e.target.value },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-900 text-slate-100 rounded-xl border border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-950/60 border-b border-slate-800 text-xs text-slate-400 font-mono">
              <span>Vista previa · src/main.cpp</span>
              <span>{generatedCpp.split('\n').length} líneas</span>
            </div>
            <pre className="p-4 text-xs font-mono leading-relaxed overflow-auto max-h-64">
              <code>{generatedCpp}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
